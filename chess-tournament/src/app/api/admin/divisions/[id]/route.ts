import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, UnauthorizedError } from "@/lib/auth";
import { parseId, capText } from "@/lib/validate";

async function guard() {
  try {
    await requireAuth()
    return null
  } catch (e) {
    if (e instanceof UnauthorizedError) return NextResponse.json({ error: "No autorizado." }, { status: 401 })
    throw e
  }
}

/** Editar información de una división. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const authError = await guard()
  if (authError) return authError

  const { id } = await params
  const divisionId = parseId(id)
  if (Number.isNaN(divisionId)) return NextResponse.json({ error: "Identificador no válido." }, { status: 400 })

  let body: Record<string, unknown>
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Solicitud no válida." }, { status: 400 })
  }

  const data: Record<string, unknown> = {}
  if (body.description !== undefined) data.description = capText(body.description, 300)

  const existing = await prisma.division.findUnique({ where: { id: divisionId }, select: { id: true } })
  if (!existing) return NextResponse.json({ error: "División no encontrada." }, { status: 404 })
  await prisma.division.update({ where: { id: divisionId }, data })
  return NextResponse.json({ ok: true })
}
