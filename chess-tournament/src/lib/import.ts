// ---------------------------------------------------------------------------
// Importación y almacenamiento de partidas PGN — lado SERVIDOR (scripts y
// worker de GitHub Actions, vía Prisma contra la base de Supabase).
//
// El PANEL usa las funciones RPC de Supabase (import_game /
// replace_game_pgn / set_move_classification) y la lógica compartida vive en
// src/lib/import-shared.ts. Aquí queda lo que necesitan la semilla, el
// importador SQLite→Supabase y el worker (procesos con DATABASE_URL).
//
// Flujo storeGame: PGN → parsePgn → validar TODO → Game + NotableMove en UNA
// transacción. El PGN original se guarda intacto; pgnHash evita duplicados
// (nunca se sobrescribe en silencio). Ninguna escritura parcial: o se guarda
// el conjunto completo, o no se guarda nada.
// ---------------------------------------------------------------------------

import { prisma } from './prisma'
import { parsePgn, pgnHash, type ParsedGame, type ParsedMove } from './pgn/parser'
import { buildNotableRows, isImportable, serializeMoves, type StoreGameInput } from './import-shared'
import { sortKeyFromDate } from './format'

export { isImportable } from './import-shared'
export type { StoreGameInput, NotableMoveRow } from './import-shared'

export interface StoreGameResult {
  ok: boolean
  gameId?: number
  duplicate?: boolean
  error?: string
}

export async function storeGame(input: StoreGameInput): Promise<StoreGameResult> {
  const { parsed, rawPgn } = input

  if (!isImportable(parsed)) {
    return {
      ok: false,
      error:
        parsed.errors.length > 0
          ? `El PGN tiene errores y no se puede importar: ${parsed.errors.join(' · ')}`
          : 'La partida no contiene movimientos válidos.',
    }
  }
  if (input.isFinal && input.tournamentId == null) {
    return { ok: false, error: 'Para marcar la partida como final, indica su torneo.' }
  }

  // Validación de relaciones ANTES de escribir nada
  if (input.divisionId != null) {
    const d = await prisma.division.findUnique({ where: { id: input.divisionId } })
    if (!d) return { ok: false, error: 'La división indicada no existe.' }
  }
  if (input.tournamentId != null) {
    const t = await prisma.tournament.findUnique({ where: { id: input.tournamentId } })
    if (!t) return { ok: false, error: 'El torneo indicado no existe.' }
  }
  if (input.encounterId != null) {
    const e = await prisma.encounter.findUnique({ where: { id: input.encounterId } })
    if (!e) return { ok: false, error: 'El enfrentamiento indicado no existe.' }
  }

  const hash = await pgnHash(rawPgn)
  const existing = await prisma.game.findUnique({ where: { pgnHash: hash } })
  if (existing) {
    return { ok: false, duplicate: true, error: 'Esta partida ya existe en la base de datos.' }
  }

  const headers = parsed.headers

  try {
    const gameId = await prisma.$transaction(async (tx) => {
      const game = await tx.game.create({
        data: {
          white: headers['White'] || 'Blancas',
          black: headers['Black'] || 'Negras',
          whiteElo: headers['WhiteElo'] || null,
          blackElo: headers['BlackElo'] || null,
          event: headers['Event'] || null,
          site: headers['Site'] || null,
          date: headers['Date'] || null,
          sortDate: sortKeyFromDate(headers['Date'] ?? null),
          round: headers['Round'] || null,
          result: parsed.result,
          eco: headers['ECO'] || null,
          openingName: headers['Opening'] || null,
          pgnOriginal: rawPgn,
          pgnHash: hash,
          moves: serializeMoves(parsed),
          headers: JSON.stringify(headers),
          plyCount: parsed.moves.length,
          hasEvals: parsed.moves.some((m) => m.evalText),
          // Parseada, aún NO analizada: el worker de GitHub Actions la analiza.
          analysisStatus: 'pending',
          divisionId: input.divisionId ?? null,
          tournamentId: input.tournamentId ?? null,
          isDemo: input.isDemo ?? false,
        },
      })

      if (input.encounterId != null) {
        await tx.encounter.update({
          where: { id: input.encounterId },
          data: { gameId: game.id },
        })
      }

      const rows = buildNotableRows(parsed.moves).map((r) => ({ gameId: game.id, ...r }))
      if (rows.length > 0) {
        await tx.notableMove.createMany({ data: rows })
      }

      if (input.isFinal && input.tournamentId != null) {
        await tx.tournament.update({
          where: { id: input.tournamentId },
          data: { finalGameId: game.id },
        })
      }

      return game.id
    })
    return { ok: true, gameId }
  } catch (e) {
    console.error('storeGame: transacción revertida', e)
    return { ok: false, error: 'No se pudo guardar la partida; la operación se ha revertido.' }
  }
}

/**
 * Sincroniza las filas NotableMove de una partida con el estado ACTUAL de
 * su JSON `Game.moves` (una fila por media-jugada clasificada). La usa el
 * worker tras analizar una partida; garantiza que la tabla derivada nunca
 * diverja del JSON de movimientos. Devuelve el número de filas resultantes.
 */
export async function syncNotableMoves(gameId: number): Promise<{ ok: boolean; count?: number; error?: string }> {
  const game = await prisma.game.findUnique({ where: { id: gameId } })
  if (!game) return { ok: false, error: 'Partida no encontrada.' }
  let moves: ParsedMove[] = []
  try {
    moves = (JSON.parse(game.moves) as { moves: ParsedMove[] }).moves ?? []
  } catch {
    return { ok: false, error: 'El JSON de movimientos de la partida está dañado.' }
  }
  const rows = buildNotableRows(moves).map((r) => ({ gameId, ...r }))
  try {
    await prisma.$transaction(async (tx) => {
      await tx.notableMove.deleteMany({ where: { gameId } })
      if (rows.length > 0) await tx.notableMove.createMany({ data: rows })
    })
    return { ok: true, count: rows.length }
  } catch (e) {
    console.error('syncNotableMoves: transacción revertida', e)
    return { ok: false, error: 'No se pudo sincronizar; la operación se ha revertido.' }
  }
}

/** Vista previa de importación: parsea sin almacenar (para el diagnóstico admin). */
export function previewParsed(parsed: ParsedGame, raw: string) {
  return {
    headers: parsed.headers,
    result: parsed.result,
    plyCount: parsed.moves.length,
    errors: parsed.errors,
    warnings: parsed.warnings,
    classified: parsed.moves.filter((m) => m.classification).length,
    evals: parsed.moves.filter((m) => m.evalText).length,
    movesPreview: parsed.moves.slice(0, 80).map((m) => ({
      ply: m.ply,
      number: m.moveNumber,
      color: m.color,
      san: m.san,
      glyph: m.sanGlyph,
      classification: m.classification ?? null,
      evalText: m.evalText ?? null,
      comment: m.comment ?? null,
    })),
  }
}

/** Conveniente para scripts: parsear todas las partidas de un PGN. */
export function parseAll(raw: string): ParsedGame[] {
  return parsePgn(raw)
}
