import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, UnauthorizedError } from "@/lib/auth";
import { parseId, parseOptionalDate, requiredText, capText } from "@/lib/validate";
import { MATCHUP_PAIRINGS } from "@/lib/queries";

async function guard() {
  try {
    await requireAuth()
    return null
  } catch (e) {
    if (e instanceof UnauthorizedError) return NextResponse.json({ error: "No autorizado." }, { status: 401 })
    throw e
  }
}

/** Crear enfrentamiento entre divisiones. */
export async function POST(request: Request) {
  const authError = await guard()
  if (authError) return authError

  let body: Record<string, unknown>
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Solicitud no válida." }, { status: 400 })
  }

  const codeA = String(body.divisionACode ?? "").toUpperCase()
  const codeB = String(body.divisionBCode ?? "").toUpperCase()
  const allowed = MATCHUP_PAIRINGS.some(([a, b]) => a === codeA && b === codeB)
  if (!allowed) {
    return NextResponse.json(
      { error: "Pareo no permitido: solo 1A vs 1B, 2A vs 2B, 3A vs 3B o 4A vs 4B." },
      { status: 400 }
    )
  }

  const [divisionA, divisionB] = await Promise.all([
    prisma.division.findUnique({ where: { code: codeA } }),
    prisma.division.findUnique({ where: { code: codeB } }),
  ])
  if (!divisionA || !divisionB) {
    return NextResponse.json({ error: "Alguna de las divisiones no existe." }, { status: 400 })
  }

  const playerA = requiredText(body.playerA, 80, "jugador de la división A")
  if (!playerA.ok) return NextResponse.json({ error: playerA.error }, { status: 400 })
  const playerB = requiredText(body.playerB, 80, "jugador de la división B")
  if (!playerB.ok) return NextResponse.json({ error: playerB.error }, { status: 400 })

  const result = body.result === "A" || body.result === "B" || body.result === "DRAW" ? body.result : null
  const date = parseOptionalDate(body.date)
  if (!date.ok) return NextResponse.json({ error: date.error }, { status: 400 })

  // La partida asociada se valida ANTES de crear el enfrentamiento: si es
  // inválida, no queda ningún registro guardado a medias.
  let gameId: number | null = null
  if (body.gameId !== undefined && body.gameId !== null && String(body.gameId).trim() !== "") {
    gameId = parseId(body.gameId)
    if (Number.isNaN(gameId)) {
      return NextResponse.json({ error: "Id de partida no válido." }, { status: 400 })
    }
    const game = await prisma.game.findUnique({ where: { id: gameId }, select: { id: true } })
    if (!game) return NextResponse.json({ error: "La partida indicada no existe." }, { status: 400 })
  }

  const encounter = await prisma.encounter.create({
    data: {
      divisionAId: divisionA.id,
      divisionBId: divisionB.id,
      date: date.date,
      sortDate: date.sortDate,
      playerA: playerA.value,
      playerB: playerB.value,
      playerAColor: body.playerAColor === "black" ? "black" : "white",
      result,
      notes: capText(body.notes, 500),
      isDemo: Boolean(body.isDemo),
      gameId,
    },
  })

  return NextResponse.json({ ok: true, id: encounter.id })
}
