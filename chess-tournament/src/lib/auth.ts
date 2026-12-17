// ---------------------------------------------------------------------------
// Autenticación administrativa
//
// - Contraseña del administrador: hash scrypt con sal aleatoria (en BD).
// - Sesiones: token aleatorio de 32 bytes; en la cookie va el token y en la
//   BD solo su sha256. Cookie HttpOnly + SameSite=Lax (+ Secure en producción).
// - Todas las operaciones administrativas verifican la sesión EN EL SERVIDOR,
//   nunca se confía en ocultar botones.
// ---------------------------------------------------------------------------

import { randomBytes, createHash } from 'node:crypto'
import { cookies } from 'next/headers'
import { prisma } from './prisma'

// Las primitivas de contraseña viven en lib/password.ts (sin dependencias de
// Next, para poder usarlas también desde los scripts de semilla).
import { hashPassword, verifyPassword, validatePasswordStrength } from './password'

export { hashPassword, verifyPassword, validatePasswordStrength }

export const SESSION_COOKIE = 'ct_session'
const SESSION_DAYS = 7

// ------------------------------ Sesiones -----------------------------------

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex')
}

/** Crea una sesión y devuelve el token (para la cookie). El usuario es único en esta instalación. */
export async function createSession(_userId: number): Promise<string> {
  const token = randomBytes(32).toString('hex')
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000)
  await prisma.adminSession.create({
    data: { tokenHash: sha256(token), expiresAt },
  })
  return token
}

/** Verifica el token de sesión de la cookie actual. Devuelve true si es válido. */
export async function isAuthed(): Promise<boolean> {
  const store = await cookies()
  const token = store.get(SESSION_COOKIE)?.value
  if (!token) return false
  const session = await prisma.adminSession.findUnique({
    where: { tokenHash: sha256(token) },
  })
  if (!session) return false
  if (session.expiresAt < new Date()) {
    await prisma.adminSession.delete({ where: { id: session.id } }).catch(() => undefined)
    return false
  }
  return true
}

/** Elimina la sesión actual (logout). */
export async function destroySession(): Promise<void> {
  const store = await cookies()
  const token = store.get(SESSION_COOKIE)?.value
  if (token) {
    await prisma.adminSession
      .delete({ where: { tokenHash: sha256(token) } })
      .catch(() => undefined)
  }
}

/** Garantía para route handlers: lanza 401 si no hay sesión válida. */
export async function requireAuth(): Promise<void> {
  if (!(await isAuthed())) {
    throw new UnauthorizedError()
  }
}

export class UnauthorizedError extends Error {
  constructor() {
    super('No autorizado')
    this.name = 'UnauthorizedError'
  }
}

/** Parámetros de la cookie de sesión. */
export function sessionCookieOptions(maxAgeSeconds = SESSION_DAYS * 24 * 60 * 60) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: maxAgeSeconds,
  }
}

// --------------------------- Usuario admin ---------------------------------

/**
 * Crea el usuario administrador si no existe (idempotente). Exige credenciales
 * del entorno con contraseña segura: nunca se crean administradores con
 * contraseñas débiles o por defecto.
 */
export async function ensureAdminUser(username: string, password: string): Promise<void> {
  const user = username.trim()
  if (!user) throw new Error('ADMIN_USERNAME es obligatorio para crear el administrador.')
  const strength = validatePasswordStrength(password)
  if (!strength.ok) throw new Error(`ADMIN_PASSWORD: ${strength.error}`)
  const existing = await prisma.adminUser.findFirst()
  if (!existing) {
    await prisma.adminUser.create({
      data: { username: user, passwordHash: hashPassword(password) },
    })
  }
}
