// ---------------------------------------------------------------------------
// Importación y almacenamiento de partidas PGN
//
// Flujo: PGN → parsePgn → validar TODO → Game + NotableMove en UNA transacción.
// - El PGN original se guarda intacto; pgnHash evita duplicados (nunca se
//   sobrescribe en silencio).
// - Las jugadas destacadas se derivan SOLO de las anotaciones presentes.
// - Ninguna operación de escritura parcial: o se guarda el conjunto completo,
//   o no se guarda nada. Los errores no se ocultan con .catch vacíos.
// ---------------------------------------------------------------------------

import { prisma } from './prisma'
import { parsePgn, pgnHash, type ParsedGame, type ParsedMove } from './pgn/parser'
import { sortKeyFromDate } from './format'
import { CLASSIFICATION_KEYS, type ClassificationKey } from './pgn/classifications'

export interface StoreGameInput {
  parsed: ParsedGame
  rawPgn: string
  divisionId?: number | null
  tournamentId?: number | null
  encounterId?: number | null
  isDemo?: boolean
  /** Marcar la partida como final del torneo indicado (requiere tournamentId). */
  isFinal?: boolean
}

export interface StoreGameResult {
  ok: boolean
  gameId?: number
  duplicate?: boolean
  error?: string
}

/** Las 10 clasificaciones admitidas (una por media-jugada clasificada). */
const VALID_CLASSIFICATIONS = new Set<string>(CLASSIFICATION_KEYS)

/** ¿Tiene la partida algún error que impida almacenarla? */
export function isImportable(parsed: ParsedGame): boolean {
  return parsed.moves.length > 0 && parsed.errors.length === 0
}

export function isValidClassification(value: string): value is ClassificationKey {
  return VALID_CLASSIFICATIONS.has(value)
}

/** Filas de NotableMove derivadas de los movimientos con clasificación. */
function buildNotableRows(gameId: number, moves: ParsedMove[]) {
  return moves
    .filter((m) => m.classification)
    .map((m) => ({
      gameId,
      ply: m.ply,
      moveNumber: m.moveNumber,
      color: m.color,
      san: m.san,
      classification: m.classification as string,
      comment: m.comment ?? null,
      evalText: m.evalText ?? null,
      fenBefore: m.fenBefore,
      fenAfter: m.fenAfter,
    }))
}

/** Serializa `Game.moves` con el formato histórico (compatibilidad con lectores). */
function serializeMoves(parsed: ParsedGame): string {
  return JSON.stringify({
    moves: parsed.moves,
    initialFen: parsed.initialFen ?? null,
    result: parsed.result,
    warnings: parsed.warnings,
    errors: parsed.errors,
  })
}

/**
 * Almacena una partida parseada. La creación de la partida, el enlace con el
 * enfrentamiento, las jugadas destacadas y el marcado como final de torneo se
 * realizan dentro de UNA transacción: si algo falla, no queda ningún registro
 * incompleto.
 */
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

  const hash = pgnHash(rawPgn)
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
          // La partida entra a la cola de análisis con motor: aún NO está
          // analizada — solo parseada. El pipeline actualiza este estado.
          analysisStatus: "pending",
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

      const rows = buildNotableRows(game.id, parsed.moves)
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
 * Re-parsea el PGN de una partida existente (sustitución de PGN).
 * Reglas:
 *  - Se valida TODO antes de tocar el registro original (que permanece
 *    intacto si la nueva versión no supera las validaciones).
 *  - Un PGN con errores o movimientos ilegales se rechaza.
 *  - Un PGN con varias partidas se rechaza con un mensaje claro (la
 *    importación multi-partida se hace desde /admin/partidas/importar).
 *  - La actualización de la partida y la regeneración de sus jugadas
 *    destacadas se ejecutan dentro de una transacción.
 */
export async function reparseGame(gameId: number, newPgn?: string): Promise<{ ok: boolean; error?: string }> {
  const game = await prisma.game.findUnique({ where: { id: gameId } })
  if (!game) return { ok: false, error: 'Partida no encontrada.' }

  const pgn = newPgn ?? game.pgnOriginal
  if (!pgn.trim()) return { ok: false, error: 'El PGN está vacío.' }

  const hash = pgnHash(pgn)
  const dup = await prisma.game.findFirst({ where: { pgnHash: hash, id: { not: gameId } } })
  if (dup) return { ok: false, error: 'El PGN sustituido duplica otra partida existente.' }

  const parsed = parsePgn(pgn)
  if (parsed.length === 0) return { ok: false, error: 'El PGN no contiene ninguna partida.' }
  if (parsed.length > 1) {
    return {
      ok: false,
      error: `El PGN contiene ${parsed.length} partidas. Deja una sola partida (cada una se importa por separado).`,
    }
  }
  const g = parsed[0]
  if (g.moves.length === 0) return { ok: false, error: 'El PGN no contiene movimientos válidos.' }
  if (g.errors.length > 0) {
    return { ok: false, error: `El PGN tiene errores y no se puede guardar: ${g.errors.join(' · ')}` }
  }

  // Conservar las clasificaciones registradas MANUALMENTE en la partida
  // actual (correcciones del administrador): se reaplican sobre el nuevo
  // análisis si la media-jugada coincide (mismo ply y mismo SAN). Así la
  // sustitución de PGN no borra el trabajo manual.
  let oldMoves: ParsedMove[] = []
  try {
    oldMoves = (JSON.parse(game.moves) as { moves: ParsedMove[] }).moves ?? []
  } catch {
    oldMoves = []
  }
  const manual = new Map<number, { classification: ClassificationKey; san: string }>()
  for (const m of oldMoves) {
    if (m.classification && m.classificationSource === 'manual') {
      manual.set(m.ply, { classification: m.classification, san: m.san })
    }
  }
  if (manual.size > 0) {
    for (const m of g.moves) {
      const keep = manual.get(m.ply)
      if (keep && keep.san === m.san) {
        m.classification = keep.classification
        m.classificationSource = 'manual'
      }
    }
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.game.update({
        where: { id: gameId },
        data: {
          white: g.headers['White'] || game.white,
          black: g.headers['Black'] || game.black,
          whiteElo: g.headers['WhiteElo'] || null,
          blackElo: g.headers['BlackElo'] || null,
          event: g.headers['Event'] || null,
          site: g.headers['Site'] || null,
          date: g.headers['Date'] || null,
          sortDate: sortKeyFromDate(g.headers['Date'] ?? null),
          round: g.headers['Round'] || null,
          result: g.result,
          eco: g.headers['ECO'] || null,
          openingName: g.headers['Opening'] || null,
          pgnOriginal: pgn,
          pgnHash: hash,
          moves: serializeMoves({
            ...g,
            moves: g.moves,
          }),
          headers: JSON.stringify(g.headers),
          plyCount: g.moves.length,
          hasEvals: g.moves.some((m) => m.evalText),
          // El nuevo PGN invalida el análisis anterior: se reinician las
          // columnas de análisis (el pipeline las vuelve a llenar). Las
          // clasificaciones manuales ya se conservaron arriba.
          analysisStatus: "pending",
          analysisEngine: null,
          analysisDepth: null,
          analyzedAt: null,
          analysisError: null,
          accuracyWhite: null,
          accuracyBlack: null,
          analysisStats: null,
        },
      })
      await tx.notableMove.deleteMany({ where: { gameId } })
      const rows = buildNotableRows(gameId, g.moves)
      if (rows.length > 0) {
        await tx.notableMove.createMany({ data: rows })
      }
    })
    return { ok: true }
  } catch (e) {
    console.error('reparseGame: transacción revertida', e)
    return { ok: false, error: 'No se pudo actualizar la partida; la operación se ha revertido.' }
  }
}

/**
 * Actualiza la clasificación manual de una media-jugada (corrección admin).
 * Solo admite las 10 claves válidas o null (eliminar la clasificación).
 * La actualización del JSON de movimientos y de su fila NotableMove es atómica.
 * El valor manual queda marcado con classificationSource='manual' para que
 * una nueva importación/sustitución de PGN pueda conservarlo.
 */
export async function setMoveClassification(
  gameId: number,
  ply: number,
  classification: string | null
): Promise<{ ok: boolean; error?: string }> {
  if (classification !== null && !isValidClassification(classification)) {
    return { ok: false, error: `Clasificación no válida: «${classification}».` }
  }

  const game = await prisma.game.findUnique({ where: { id: gameId } })
  if (!game) return { ok: false, error: 'Partida no encontrada.' }
  const data = JSON.parse(game.moves) as { moves: ParsedMove[] }
  const idx = data.moves.findIndex((m) => m.ply === ply)
  if (idx === -1) return { ok: false, error: `No existe la media-jugada ${ply}.` }
  data.moves[idx].classification = (classification ?? undefined) as ClassificationKey | undefined
  if (classification) {
    data.moves[idx].classificationSource = 'manual'
  } else {
    delete data.moves[idx].classificationSource
  }

  const m = data.moves[idx]
  try {
    await prisma.$transaction(async (tx) => {
      await tx.game.update({
        where: { id: gameId },
        data: { moves: JSON.stringify(data) },
      })
      await tx.notableMove.deleteMany({ where: { gameId, ply } })
      if (classification) {
        await tx.notableMove.create({
          data: {
            gameId,
            ply: m.ply,
            moveNumber: m.moveNumber,
            color: m.color,
            san: m.san,
            classification,
            comment: m.comment ?? null,
            evalText: m.evalText ?? null,
            fenBefore: m.fenBefore,
            fenAfter: m.fenAfter,
          },
        })
      }
    })
    return { ok: true }
  } catch (e) {
    console.error('setMoveClassification: transacción revertida', e)
    return { ok: false, error: 'No se pudo actualizar la clasificación; la operación se ha revertido.' }
  }
}

/**
 * Sincroniza las filas NotableMove de una partida con el estado ACTUAL de
 * su JSON `Game.moves` (una fila por media-jugada clasificada). Se usa tras
 * re-analizar partidas almacenadas (p. ej. al mejorar el lector de PGN) y
 * garantiza que la tabla derivada nunca diverja del JSON de movimientos.
 * Devuelve el número de filas resultantes.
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
  const rows = buildNotableRows(gameId, moves)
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
export function previewImport(raw: string) {
  const parsed = parsePgn(raw)
  return parsed.map((g, i) => ({
    index: i,
    headers: g.headers,
    result: g.result,
    plyCount: g.moves.length,
    errors: g.errors,
    warnings: g.warnings,
    classified: g.moves.filter((m) => m.classification).length,
    evals: g.moves.filter((m) => m.evalText).length,
    hash: pgnHash(raw), // el hash completo por bloque se calcula al confirmar
    movesPreview: g.moves.slice(0, 80).map((m) => ({
      ply: m.ply,
      number: m.moveNumber,
      color: m.color,
      san: m.san,
      glyph: m.sanGlyph,
      classification: m.classification ?? null,
      evalText: m.evalText ?? null,
      comment: m.comment ?? null,
    })),
  }))
}
