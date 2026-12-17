// ---------------------------------------------------------------------------
// Limitación de intentos de inicio de sesión (protección contra fuerza bruta).
//
// El registro es PERSISTENTE (tabla LoginAttempt): funciona aunque el
// despliegue utilice varias instancias o funciones serverless que compartan
// la base de datos — un simple contador en memoria no bastaría.
//
// Política: 5 fallos por combinación IP+usuario en 15 minutos; a partir de
// ahí, bloqueo temporal progresivo (30 s, 1 min, 2 min, 5 min, 15 min).
// Un inicio de sesión correcto limpia los fallos de esa combinación.
// ---------------------------------------------------------------------------

import { prisma } from './prisma'

const WINDOW_MS = 15 * 60 * 1000 // ventana en la que se cuentan los fallos
const MAX_FAILURES = 5 // fallos permitidos antes del bloqueo
const LOCKOUT_STEPS_MS = [30_000, 60_000, 120_000, 300_000, 900_000] // bloqueo progresivo
const RETENTION_MS = 24 * 60 * 60 * 1000 // los registros se limpian tras 24 h

export interface RateLimitResult {
  allowed: boolean
  retryAfterSeconds?: number
}

/** IP del cliente a partir de las cabeceras (con proxy inverso delante). */
export function clientIpFrom(headers: Headers): string {
  const fwd = headers.get('x-forwarded-for')
  if (fwd) return fwd.split(',')[0].trim()
  return headers.get('x-real-ip')?.trim() || 'local'
}

function normalize(username: string): string {
  return username.trim().toLowerCase()
}

/** ¿Puede intentarse un inicio de sesión para esta combinación IP+usuario? */
export async function checkLoginAllowed(ip: string, username: string): Promise<RateLimitResult> {
  const failures = await prisma.loginAttempt.findMany({
    where: {
      ip,
      username: normalize(username),
      success: false,
      createdAt: { gte: new Date(Date.now() - WINDOW_MS) },
    },
    orderBy: { createdAt: 'desc' },
    take: MAX_FAILURES + LOCKOUT_STEPS_MS.length,
    select: { createdAt: true },
  })
  if (failures.length <= MAX_FAILURES) return { allowed: true }

  // Bloqueo progresivo desde el último fallo registrado
  const step = Math.min(failures.length - MAX_FAILURES - 1, LOCKOUT_STEPS_MS.length - 1)
  const waitMs = LOCKOUT_STEPS_MS[step]
  const elapsed = Date.now() - failures[0].createdAt.getTime()
  if (elapsed < waitMs) {
    return { allowed: false, retryAfterSeconds: Math.ceil((waitMs - elapsed) / 1000) }
  }
  return { allowed: true }
}

/** Registra el resultado de un intento y depura registros caducados. */
export async function recordLoginAttempt(ip: string, username: string, success: boolean): Promise<void> {
  if (success) {
    // Con un acceso correcto, los fallos recientes dejan de contar
    await prisma.loginAttempt.deleteMany({ where: { ip, username: normalize(username) } })
  } else {
    await prisma.loginAttempt.create({ data: { ip, username: normalize(username), success: false } })
  }
  await prisma.loginAttempt.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - RETENTION_MS) } } })
}
