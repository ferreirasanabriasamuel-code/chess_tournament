import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, UnauthorizedError } from "@/lib/auth";
import { parseId, parseOptionalId, parseOptionalDate, requiredText, capText } from "@/lib/validate";

async function guard() {
  try {
    await requireAuth()
    return null
  } catch (e) {
    if (e instanceof UnauthorizedError) return NextResponse.json({ error: "No autorizado." }, { status: 401 })
    throw e
  }
}

/** Editar enfrentamiento. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const authError = await guard()
  if (authError) return authError

  const { id } = await params
  const encounterId = parseId(id)
  if (Number.isNaN(encounterId)) return NextResponse.json({ error: "Identificador no válido." }, { status: 400 })

  let body: Record<string, unknown>
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Solicitud no válida." }, { status: 400 })
  }

  const data: Record<string, unknown> = {}
  if (body.playerA !== undefined) {
    const v = requiredText(body.playerA, 80, "jugador de la división A")
    if (!v.ok) return NextResponse.json({ error: v.error }, { status: 400 })
    data.playerA = v.value
  }
  if (body.playerB !== undefined) {
    const v = requiredText(body.playerB, 80, "jugador de la división B")
    if (!v.ok) return NextResponse.json({ error: v.error }, { status: 400 })
    data.playerB = v.value
  }
  if (body.result !== undefined) {
    data.result = body.result === "A" || body.result === "B" || body.result === "DRAW" ? body.result : null
  }
  if (body.playerAColor !== undefined) {
    data.playerAColor = body.playerAColor === "black" ? "black" : "white"
  }
  if (body.date !== undefined) {
    const d = parseOptionalDate(body.date)
    if (!d.ok) return NextResponse.json({ error: d.error }, { status: 400 })
    data.date = d.date
    data.sortDate = d.sortDate
  }
  if (body.notes !== undefined) data.notes = capText(body.notes, 500)
  if (body.gameId !== undefined) {
    const gameId = parseOptionalId(body.gameId)
    if (Number.isNaN(gameId)) {
      return NextResponse.json({ error: "Id de partida no válido." }, { status: 400 })
    }
    if (gameId) {
      const game = await prisma.game.findUnique({ where: { id: gameId }, select: { id: true } })
      if (!game) return NextResponse.json({ error: "La partida no existe." }, { status: 400 })
      data.gameId = gameId
    } else {
      data.gameId = null
    }
  }

  const existing = await prisma.encounter.findUnique({ where: { id: encounterId }, select: { id: true } })
  if (!existing) return NextResponse.json({ error: "Enfrentamiento no encontrado." }, { status: 404 })
  await prisma.encounter.update({ where: { id: encounterId }, data })
  return NextResponse.json({ ok: true })
}

/** Eliminar enfrentamiento (la partida asociada se conserva). */
export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const authError = await guard()
  if (authError) return authError

  const { id } = await params
  const encounterId = parseId(id)
  if (Number.isNaN(encounterId)) return NextResponse.json({ error: "Identificador no válido." }, { status: 400 })

  const encounter = await prisma.encounter.findUnique({ where: { id: encounterId }, select: { id: true } })
  if (!encounter) return NextResponse.json({ error: "Enfrentamiento no encontrado." }, { status: 404 })

  await prisma.encounter.delete({ where: { id: encounterId } })
  return NextResponse.json({ ok: true })
}
