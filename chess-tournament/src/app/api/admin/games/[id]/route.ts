import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, UnauthorizedError } from "@/lib/auth";
import { reparseGame, setMoveClassification } from "@/lib/import";
import { enqueueAnalysis } from "@/lib/analysis/jobs";
import { parseId, parseOptionalId, parseOptionalDate, requiredText, capText, MAX_PGN_CHARS } from "@/lib/validate";

async function guard() {
  try {
    await requireAuth()
    return null
  } catch (e) {
    if (e instanceof UnauthorizedError) return NextResponse.json({ error: "No autorizado." }, { status: 401 })
    throw e
  }
}

/**
 * PATCH /api/admin/games/[id]
 *  - { action: "meta", white, black, eco, openingName, divisionId, tournamentId, date }
 *  - { action: "reparse", pgn? }            → sustituir/reprocesar el PGN
 *  - { action: "classify", ply, classification }
 */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const authError = await guard()
  if (authError) return authError

  const { id } = await params
  const gameId = parseId(id)
  if (Number.isNaN(gameId)) return NextResponse.json({ error: "Identificador no válido." }, { status: 400 })

  let body: Record<string, unknown>
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Solicitud no válida." }, { status: 400 })
  }

  // ------------------ Corrección de clasificación de una jugada ------------------
  if (body.action === "classify") {
    const ply = parseId(body.ply)
    if (Number.isNaN(ply)) {
      return NextResponse.json({ error: "Media-jugada no válida." }, { status: 400 })
    }
    const classification =
      typeof body.classification === "string" && body.classification !== "" ? body.classification : null
    const result = await setMoveClassification(gameId, ply, classification)
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 })
    return NextResponse.json({ ok: true })
  }

  // ------------------ Sustituir PGN ------------------
  if (body.action === "reparse") {
    if (typeof body.pgn === "string" && body.pgn.length > MAX_PGN_CHARS) {
      return NextResponse.json(
        { error: `El PGN supera el tamaño máximo admitido (${Math.round(MAX_PGN_CHARS / 1024)} KB).` },
        { status: 413 }
      )
    }
    const result = await reparseGame(gameId, typeof body.pgn === "string" && body.pgn.trim() ? body.pgn : undefined)
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 })
    // Tras sustituir el PGN, re-lanzar el análisis automático (la cola es
    // idempotente y los datos anteriores ya fueron reiniciados por reparseGame).
    enqueueAnalysis(gameId)
    return NextResponse.json({ ok: true })
  }

  // ------------------ Metadatos ------------------
  const data: Record<string, unknown> = {}
  if (body.white !== undefined) {
    const v = requiredText(body.white, 80, "nombre de blancas")
    if (!v.ok) return NextResponse.json({ error: v.error }, { status: 400 })
    data.white = v.value
  }
  if (body.black !== undefined) {
    const v = requiredText(body.black, 80, "nombre de negras")
    if (!v.ok) return NextResponse.json({ error: v.error }, { status: 400 })
    data.black = v.value
  }
  if (body.eco !== undefined) {
    data.eco = capText(body.eco, 12)?.toUpperCase() ?? null
  }
  if (body.openingName !== undefined) {
    data.openingName = capText(body.openingName, 120)
  }
  if (body.date !== undefined) {
    const d = parseOptionalDate(body.date)
    if (!d.ok) return NextResponse.json({ error: d.error }, { status: 400 })
    data.date = d.date
    data.sortDate = d.sortDate
  }
  if (body.divisionId !== undefined) {
    const divisionId = parseOptionalId(body.divisionId)
    if (Number.isNaN(divisionId)) {
      return NextResponse.json({ error: "Id de división no válido." }, { status: 400 })
    }
    if (divisionId) {
      const d = await prisma.division.findUnique({ where: { id: divisionId } })
      if (!d) return NextResponse.json({ error: "La división no existe." }, { status: 400 })
      data.divisionId = divisionId
    } else {
      data.divisionId = null
    }
  }
  if (body.tournamentId !== undefined) {
    const tournamentId = parseOptionalId(body.tournamentId)
    if (Number.isNaN(tournamentId)) {
      return NextResponse.json({ error: "Id de torneo no válido." }, { status: 400 })
    }
    if (tournamentId) {
      const t = await prisma.tournament.findUnique({ where: { id: tournamentId } })
      if (!t) return NextResponse.json({ error: "El torneo no existe." }, { status: 400 })
      data.tournamentId = tournamentId
    } else {
      data.tournamentId = null
    }
  }

  const game = await prisma.game.findUnique({ where: { id: gameId }, select: { id: true } })
  if (!game) return NextResponse.json({ error: "Partida no encontrada." }, { status: 404 })
  await prisma.game.update({ where: { id: gameId }, data })
  return NextResponse.json({ ok: true })
}

/** Eliminar partida (con sus jugadas destacadas, en cascada). */
export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const authError = await guard()
  if (authError) return authError

  const { id } = await params
  const gameId = parseId(id)
  if (Number.isNaN(gameId)) return NextResponse.json({ error: "Identificador no válido." }, { status: 400 })

  const game = await prisma.game.findUnique({ where: { id: gameId }, select: { id: true } })
  if (!game) return NextResponse.json({ error: "Partida no encontrada." }, { status: 404 })

  // Los torneos que la tenían como final quedan sin partida final (SetNull)
  await prisma.game.delete({ where: { id: gameId } })
  return NextResponse.json({ ok: true })
}
