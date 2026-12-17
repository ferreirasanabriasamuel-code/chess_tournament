// ---------------------------------------------------------------------------
// Primitivas de contraseña (sin dependencias de Next: usables desde scripts).
// - Hash scrypt con sal aleatoria de 16 bytes por usuario.
// - Validación de fortaleza mínima para la contraseña del administrador.
// ---------------------------------------------------------------------------

import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'

/** Longitud mínima exigida a la contraseña del administrador. */
export const MIN_PASSWORD_LENGTH = 10

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex')
  const hash = scryptSync(password, salt, 64).toString('hex')
  return `${salt}:${hash}`
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(':')
  if (!salt || !hash) return false
  const candidate = scryptSync(password, salt, 64)
  const expected = Buffer.from(hash, 'hex')
  if (candidate.length !== expected.length) return false
  return timingSafeEqual(candidate, expected)
}

export interface PasswordStrength {
  ok: boolean
  error?: string
}

/**
 * Fortaleza mínima de la contraseña inicial del administrador:
 * longitud y combinación de letras y números. Nunca hay contraseñas por defecto.
 */
export function validatePasswordStrength(password: string): PasswordStrength {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return { ok: false, error: `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.` }
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return { ok: false, error: 'La contraseña debe combinar letras y números.' }
  }
  return { ok: true }
}
