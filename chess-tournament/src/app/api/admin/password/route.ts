import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, UnauthorizedError, hashPassword, verifyPassword, validatePasswordStrength } from "@/lib/auth";

async function guard() {
  try {
    await requireAuth()
    return null
  } catch (e) {
    if (e instanceof UnauthorizedError) return NextResponse.json({ error: "No autorizado." }, { status: 401 })
    throw e
  }
}

/** Cambiar la contraseña del administrador. */
export async function POST(request: Request) {
  const authError = await guard()
  if (authError) return authError

  let body: { currentPassword?: string; newPassword?: string }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Solicitud no válida." }, { status: 400 })
  }

  const { currentPassword, newPassword } = body
  if (!currentPassword || !newPassword) {
    return NextResponse.json({ error: "Indica la contraseña actual y la nueva." }, { status: 400 })
  }
  const strength = validatePasswordStrength(newPassword)
  if (!strength.ok) {
    return NextResponse.json({ error: strength.error }, { status: 400 })
  }

  const user = await prisma.adminUser.findFirst()
  if (!user) return NextResponse.json({ error: "No hay administrador configurado." }, { status: 404 })
  if (!verifyPassword(currentPassword, user.passwordHash)) {
    return NextResponse.json({ error: "La contraseña actual no es correcta." }, { status: 401 })
  }

  await prisma.adminUser.update({
    where: { id: user.id },
    data: { passwordHash: hashPassword(newPassword) },
  })

  // Caducar todas las sesiones (forzar nuevo login)
  await prisma.adminSession.deleteMany()

  return NextResponse.json({ ok: true })
}
