// ---------------------------------------------------------------------------
// Restablece las credenciales del administrador.
//
// Lee ADMIN_USERNAME / ADMIN_PASSWORD del entorno (.env) y:
//   1. Exige una contraseña que pase la validación de fortaleza.
//   2. Elimina el usuario actual y TODAS sus sesiones (quedan invalidadas).
//   3. Crea el administrador nuevo en una transacción.
//
// Uso:  npm run reset-admin
// ---------------------------------------------------------------------------

import { PrismaClient } from '@prisma/client'
import { hashPassword, validatePasswordStrength } from '../src/lib/password'

const prisma = new PrismaClient()

async function main() {
  const username = (process.env.ADMIN_USERNAME || '').trim()
  const password = process.env.ADMIN_PASSWORD || ''

  if (!username) throw new Error('Falta ADMIN_USERNAME en el entorno (ver .env.example).')
  if (!password) throw new Error('Falta ADMIN_PASSWORD en el entorno (ver .env.example).')

  const strength = validatePasswordStrength(password)
  if (!strength.ok) throw new Error(`ADMIN_PASSWORD: ${strength.error}`)

  await prisma.$transaction([
    // Las sesiones no tienen FK al usuario: se limpian explícitamente
    prisma.adminSession.deleteMany({}),
    prisma.adminUser.deleteMany({}),
    prisma.adminUser.create({ data: { username, passwordHash: hashPassword(password) } }),
  ])

  console.log(`✓ Administrador restablecido: "${username}"`)
  console.log('  Las sesiones anteriores quedaron invalidadas; inicia sesión de nuevo.')
}

main()
  .catch((e) => {
    console.error('✗', e instanceof Error ? e.message : e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
