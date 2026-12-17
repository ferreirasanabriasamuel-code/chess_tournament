import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, UnauthorizedError } from "@/lib/auth";
import { parseId, parseOptionalDate, requiredText, capText } from "@/lib/validate";

async function guard() {
  try {
    await requireAuth()
    return null
  } catch (e) {
    if (e instanceof UnauthorizedError) return NextResponse.json({ error: "No autorizado." }, { status: 401 })
    throw e
  }
}

/** Editar torneo. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const authError = await guard()
  if (authError) return authError

  const { id } = await params
  const tournamentId = parseId(id)
  if (Number.isNaN(tournamentId)) return NextResponse.json({ error: "Identificador no válido." }, { status: 400 })

  let body: Record<string, unknown>
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Solicitud no válida." }, { status: 400 })
  }

  const data: Record<string, unknown> = {}
  if (body.name !== undefined) {
    const name = requiredText(body.name, 120, "nombre")
    if (!name.ok) return NextResponse.json({ error: name.error }, { status: 400 })
    data.name = name.value
  }
  if (body.divisionId !== undefined) {
    const divisionId = parseId(body.divisionId)
    if (Number.isNaN(divisionId)) {
      return NextResponse.json({ error: "Id de división no válido." }, { status: 400 })
    }
    const division = await prisma.division.findUnique({ where: { id: divisionId } })
    if (!division) return NextResponse.json({ error: "La división no existe." }, { status: 400 })
    data.divisionId = divisionId
  }
  if (body.date !== undefined) {
    const d = parseOptionalDate(body.date)
    if (!d.ok) return NextResponse.json({ error: d.error }, { status: 400 })
    data.date = d.date
    data.sortDate = d.sortDate
  }
  data.location = body.location !== undefined ? capText(body.location, 120) : undefined
  data.finalist1 = body.finalist1 !== undefined ? capText(body.finalist1, 80) : undefined
  data.finalist2 = body.finalist2 !== undefined ? capText(body.finalist2, 80) : undefined
  data.result = body.result !== undefined ? capText(body.result, 40) : undefined
  data.champion = body.champion !== undefined ? capText(body.champion, 80) : undefined
  data.notes = body.notes !== undefined ? capText(body.notes, 500) : undefined
  for (const key of Object.keys(data)) {
    if (data[key] === undefined) delete data[key]
  }
  if (body.finalGameId !== undefined) {
    if (body.finalGameId === null || String(body.finalGameId).trim() === "") {
      data.finalGameId = null
    } else {
      const finalGameId = parseId(body.finalGameId)
      if (Number.isNaN(finalGameId)) {
        return NextResponse.json({ error: "Id de partida no válido." }, { status: 400 })
      }
      const game = await prisma.game.findUnique({ where: { id: finalGameId }, select: { id: true } })
      if (!game) return NextResponse.json({ error: "La partida no existe." }, { status: 400 })
      data.finalGameId = finalGameId
    }
  }

  const existing = await prisma.tournament.findUnique({ where: { id: tournamentId }, select: { id: true } })
  if (!existing) return NextResponse.json({ error: "Torneo no encontrado." }, { status: 404 })
  await prisma.tournament.update({ where: { id: tournamentId }, data })
  return NextResponse.json({ ok: true })
}

/** Eliminar torneo (las partidas asociadas se conservan, quedan sin torneo). */
export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const authError = await guard()
  if (authError) return authError

  const { id } = await params
  const tournamentId = parseId(id)
  if (Number.isNaN(tournamentId)) return NextResponse.json({ error: "Identificador no válido." }, { status: 400 })

  const existing = await prisma.tournament.findUnique({ where: { id: tournamentId }, select: { id: true } })
  if (!existing) return NextResponse.json({ error: "Torneo no encontrado." }, { status: 404 })

  // Desasociar partidas antes de borrar (no se destruyen partidas en silencio)
  await prisma.game.updateMany({ where: { tournamentId }, data: { tournamentId: null } })
  await prisma.tournament.delete({ where: { id: tournamentId } })
  return NextResponse.json({ ok: true })
}
