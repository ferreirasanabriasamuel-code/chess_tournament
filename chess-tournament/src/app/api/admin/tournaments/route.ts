import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, UnauthorizedError } from "@/lib/auth";
import { parseId, parseOptionalDate, requiredText, capText } from "@/lib/validate";

/** Crear torneo. */
export async function POST(request: Request) {
  try {
    await requireAuth()
  } catch (e) {
    if (e instanceof UnauthorizedError) return NextResponse.json({ error: "No autorizado." }, { status: 401 })
    throw e
  }

  let body: Record<string, unknown>
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Solicitud no válida." }, { status: 400 })
  }

  const name = requiredText(body.name, 120, "nombre del torneo")
  if (!name.ok) return NextResponse.json({ error: name.error }, { status: 400 })

  const divisionId = parseId(body.divisionId)
  if (Number.isNaN(divisionId)) return NextResponse.json({ error: "Selecciona una división." }, { status: 400 })

  const division = await prisma.division.findUnique({ where: { id: divisionId } })
  if (!division) return NextResponse.json({ error: "La división no existe." }, { status: 400 })

  const date = parseOptionalDate(body.date)
  if (!date.ok) return NextResponse.json({ error: date.error }, { status: 400 })

  const tournament = await prisma.tournament.create({
    data: {
      name: name.value,
      divisionId,
      date: date.date,
      sortDate: date.sortDate,
      location: capText(body.location, 120),
      finalist1: capText(body.finalist1, 80),
      finalist2: capText(body.finalist2, 80),
      result: capText(body.result, 40),
      champion: capText(body.champion, 80),
      notes: capText(body.notes, 500),
      isDemo: Boolean(body.isDemo),
    },
  })
  return NextResponse.json({ ok: true, id: tournament.id })
}
