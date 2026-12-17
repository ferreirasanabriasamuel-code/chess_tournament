import { NextResponse } from "next/server";
import { requireAuth, UnauthorizedError } from "@/lib/auth";
import { splitPgnGames, parsePgnGame, pgnHash } from "@/lib/pgn/parser";
import { storeGame } from "@/lib/import";
import { enqueueAnalysis } from "@/lib/analysis/jobs";
import { ANALYSIS_DEPTH } from "@/lib/analysis/engine";
import { parseOptionalId, MAX_PGN_CHARS, MAX_IMPORT_GAMES } from "@/lib/validate";
import { prisma } from "@/lib/prisma";

async function guard() {
  try {
    await requireAuth()
    return null
  } catch (e) {
    if (e instanceof UnauthorizedError) return NextResponse.json({ error: "No autorizado." }, { status: 401 })
    throw e
  }
}

/** Reconstruye el texto PGN de un bloque (encabezados + jugadas). */
function blockToPgn(block: { headers: Record<string, string>; movetext: string }): string {
  const headerLines = Object.entries(block.headers)
    .map(([k, v]) => `[${k} "${v}"]`)
    .join("\n")
  const movetext = block.movetext.trim()
  return headerLines ? `${headerLines}\n\n${movetext}` : movetext
}

/**
 * POST /api/admin/games/import
 *  - { pgn, dryRun: true }  → diagnóstico de todas las partidas del archivo.
 *  - { pgn, gameIndex, ... } → confirma e importa la partida indicada.
 */
export async function POST(request: Request) {
  const authError = await guard()
  if (authError) return authError

  let body: Record<string, unknown>
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Solicitud no válida." }, { status: 400 })
  }

  const pgn = typeof body.pgn === "string" ? body.pgn : ""
  if (!pgn.trim()) {
    return NextResponse.json({ error: "Pega un PGN o selecciona un archivo." }, { status: 400 })
  }
  if (pgn.length > MAX_PGN_CHARS) {
    return NextResponse.json(
      { error: `El PGN supera el tamaño máximo admitido (${Math.round(MAX_PGN_CHARS / 1024)} KB).` },
      { status: 413 }
    )
  }

  const blocks = splitPgnGames(pgn)
  if (blocks.length === 0) {
    return NextResponse.json({ error: "No se ha encontrado ninguna partida en el PGN." }, { status: 400 })
  }
  if (blocks.length > MAX_IMPORT_GAMES) {
    return NextResponse.json(
      { error: `El archivo contiene ${blocks.length} partidas; el máximo admitido es ${MAX_IMPORT_GAMES}.` },
      { status: 400 }
    )
  }

  // ---------------------- Paso 1: diagnóstico ----------------------
  if (body.dryRun) {
    const reports = []
    for (let i = 0; i < blocks.length; i++) {
      const raw = blockToPgn(blocks[i])
      const parsed = parsePgnGame(blocks[i])
      const hash = pgnHash(raw)
      const duplicate = await prisma.game.findUnique({ where: { pgnHash: hash } })
      const classified = parsed.moves.filter((m) => m.classification).length
      reports.push({
        index: i,
        headers: parsed.headers,
        result: parsed.result,
        plyCount: parsed.moves.length,
        errors: parsed.errors,
        warnings: parsed.warnings,
        classifiedCount: classified,
        evalCount: parsed.moves.filter((m) => m.evalText).length,
        duplicate: duplicate
          ? { id: duplicate.id, white: duplicate.white, black: duplicate.black }
          : null,
        importable: parsed.moves.length > 0 && parsed.errors.length === 0,
        // El análisis con Stockfish se ejecuta SOLO al confirmar la
        // importación: cada partida genera plyCount + 1 posiciones a
        // analizar a profundidad fija. Sin pasos manuales.
        analysisPlan: {
          automatic: true,
          positions: parsed.moves.length + 1,
          depth: ANALYSIS_DEPTH,
        },
      })
    }
    return NextResponse.json({ ok: true, games: reports })
  }

  // ---------------------- Paso 2: confirmar importación ----------------------
  const gameIndex = parseInt(String(body.gameIndex ?? "0"), 10)
  if (Number.isNaN(gameIndex) || gameIndex < 0 || gameIndex >= blocks.length) {
    return NextResponse.json({ error: "Índice de partida no válido." }, { status: 400 })
  }

  const raw = blockToPgn(blocks[gameIndex])
  const parsed = parsePgnGame(blocks[gameIndex])
  if (parsed.moves.length === 0) {
    return NextResponse.json({ error: "La partida no contiene movimientos válidos." }, { status: 400 })
  }
  if (parsed.errors.length > 0) {
    return NextResponse.json(
      { error: `El PGN tiene errores y no se puede importar: ${parsed.errors.join(" · ")}` },
      { status: 400 }
    )
  }

  // Contexto opcional (relaciones validadas dentro de storeGame, antes de escribir)
  const divisionId = parseOptionalId(body.divisionId)
  const tournamentId = parseOptionalId(body.tournamentId)
  const encounterId = parseOptionalId(body.encounterId)
  if (Number.isNaN(divisionId)) {
    return NextResponse.json({ error: "Id de división no válido." }, { status: 400 })
  }
  if (Number.isNaN(tournamentId)) {
    return NextResponse.json({ error: "Id de torneo no válido." }, { status: 400 })
  }
  if (Number.isNaN(encounterId)) {
    return NextResponse.json({ error: "Id de enfrentamiento no válido." }, { status: 400 })
  }

  const result = await storeGame({
    parsed,
    rawPgn: raw,
    divisionId,
    tournamentId,
    encounterId,
    isDemo: Boolean(body.isDemo),
    isFinal: Boolean(body.isFinal),
  })

  if (!result.ok) {
    return result.duplicate
      ? NextResponse.json({ error: "Esta partida ya está almacenada (duplicado)." }, { status: 409 })
      : NextResponse.json({ error: result.error }, { status: 400 })
  }

  // Análisis automático con Stockfish: sin pasos manuales. El trabajo corre
  // en segundo plano (cola serial) y el panel consulta su progreso en
  // GET /api/admin/games/[id]/analysis.
  const analysisJob = enqueueAnalysis(result.gameId!)

  return NextResponse.json({
    ok: true,
    id: result.gameId,
    analysis: {
      queued: true,
      status: analysisJob.status,
      depth: ANALYSIS_DEPTH,
    },
  })
}
