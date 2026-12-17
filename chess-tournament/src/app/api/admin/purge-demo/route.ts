import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, UnauthorizedError } from "@/lib/auth";

async function guard() {
  try {
    await requireAuth()
    return null
  } catch (e) {
    if (e instanceof UnauthorizedError) return NextResponse.json({ error: "No autorizado." }, { status: 401 })
    throw e
  }
}

/** Eliminar todos los datos de demostración (marcados con isDemo). */
export async function POST() {
  const authError = await guard()
  if (authError) return authError

  // Partidas demo primero (sus jugadas destacadas caen en cascada;
  // torneos/enfrentamientos quedan sin partida final/asociada por SetNull).
  // Todo el conjunto se elimina en una transacción: o se limpia todo, o nada.
  const deleted = await prisma.$transaction(async (tx) => {
    const games = await tx.game.deleteMany({ where: { isDemo: true } })
    const tournaments = await tx.tournament.deleteMany({ where: { isDemo: true } })
    const encounters = await tx.encounter.deleteMany({ where: { isDemo: true } })
    return { games, tournaments, encounters }
  })

  return NextResponse.json({
    ok: true,
    deleted: {
      games: deleted.games.count,
      tournaments: deleted.tournaments.count,
      encounters: deleted.encounters.count,
    },
  })
}
