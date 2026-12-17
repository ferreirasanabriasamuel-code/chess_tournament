import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyPassword, createSession, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth";
import { checkLoginAllowed, recordLoginAttempt, clientIpFrom } from "@/lib/rateLimit";

export async function POST(request: Request) {
  let body: { username?: string; password?: string }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Solicitud no válida." }, { status: 400 })
  }

  const { username, password } = body
  if (!username || !password) {
    return NextResponse.json({ error: "Indica usuario y contraseña." }, { status: 400 })
  }

  // Protección contra fuerza bruta: límite persistente por IP+usuario.
  // Se aplica también a usuarios inexistentes para no revelar cuáles existen.
  const ip = clientIpFrom(request.headers)
  const limit = await checkLoginAllowed(ip, username)
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Demasiados intentos fallidos. Inténtalo de nuevo más tarde." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds ?? 60) } }
    )
  }

  const user = await prisma.adminUser.findUnique({ where: { username } })
  if (!user || !verifyPassword(password, user.passwordHash)) {
    await recordLoginAttempt(ip, username, false)
    // Mensaje genérico: no revelar si el usuario existe
    return NextResponse.json({ error: "Credenciales incorrectas." }, { status: 401 })
  }

  await recordLoginAttempt(ip, username, true)

  const token = await createSession(user.id)
  const response = NextResponse.json({ ok: true })
  response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions())
  return response
}
