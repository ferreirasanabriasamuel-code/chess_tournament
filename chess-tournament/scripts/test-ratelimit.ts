// ---------------------------------------------------------------------------
// Pruebas de la limitación de intentos de inicio de sesión (fuerza bruta):
// bloqueo progresivo, restauración tras un login correcto e independencia
// entre combinaciones IP+usuario.
//
// Se ejecuta contra una base de datos TEMPORAL:
//   DATABASE_URL=file:./db/test-ratelimit.db npx prisma db push
//   DATABASE_URL=file:./db/test-ratelimit.db npm run test:ratelimit
// ---------------------------------------------------------------------------

import { PrismaClient } from '@prisma/client'
import { checkLoginAllowed, recordLoginAttempt } from '../src/lib/rateLimit'

const url = process.env.DATABASE_URL ?? ''
if (!url.includes('test-ratelimit')) {
  console.error('✗ Este script debe apuntar a una base de datos de prueba (DATABASE_URL con "test-ratelimit").')
  process.exit(1)
}

const prisma = new PrismaClient()

let passed = 0
let failed = 0
function check(name: string, condition: boolean, detail?: string) {
  if (condition) {
    passed++
    console.log(`  ✓ ${name}`)
  } else {
    failed++
    console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`)
  }
}

async function main() {
  console.log('\n=== Bloqueo tras fallos repetidos ===')

  const ip = '203.0.113.10'
  const user = 'admin'

  const r0 = await checkLoginAllowed(ip, user)
  check('sin fallos previos: permitido', r0.allowed)

  for (let i = 1; i <= 5; i++) {
    await recordLoginAttempt(ip, user, false)
  }
  const r5 = await checkLoginAllowed(ip, user)
  check('con 5 fallos: todavía permitido (límite)', r5.allowed)

  await recordLoginAttempt(ip, user, false)
  const r6 = await checkLoginAllowed(ip, user)
  check(
    '6º fallo: bloqueado ~30 s',
    !r6.allowed && r6.retryAfterSeconds !== undefined && r6.retryAfterSeconds <= 30,
    `retryAfter=${r6.retryAfterSeconds}`
  )

  console.log('\n=== Bloqueo progresivo (fallos históricos) ===')

  // 7 fallos, el más reciente hace pocos segundos: bloqueo de 60 s activo
  await prisma.loginAttempt.deleteMany({})
  const now = Date.now()
  await prisma.loginAttempt.createMany({
    data: Array.from({ length: 7 }, (_, i) => ({
      ip,
      username: user,
      success: false,
      createdAt: new Date(now - (7 - i) * 10_000),
    })),
  })
  const r7 = await checkLoginAllowed(ip, user)
  check(
    '7 fallos en la ventana: bloqueo de 60 s',
    !r7.allowed && r7.retryAfterSeconds !== undefined && r7.retryAfterSeconds > 30,
    `retryAfter=${r7.retryAfterSeconds}`
  )

  // Fallos fuera de la ventana de 15 minutos: no cuentan
  await prisma.loginAttempt.deleteMany({})
  await prisma.loginAttempt.createMany({
    data: Array.from({ length: 7 }, () => ({
      ip,
      username: user,
      success: false,
      createdAt: new Date(now - 20 * 60_000),
    })),
  })
  const rOld = await checkLoginAllowed(ip, user)
  check('fallos de hace más de 15 minutos: permitido', rOld.allowed)

  console.log('\n=== Restauración e independencia ===')

  await prisma.loginAttempt.deleteMany({})
  for (let i = 0; i < 6; i++) {
    await recordLoginAttempt(ip, user, false)
  }
  const rBlocked = await checkLoginAllowed(ip, user)
  check('bloqueado antes del login correcto', !rBlocked.allowed)

  await recordLoginAttempt(ip, user, true)
  const rReset = await checkLoginAllowed(ip, user)
  check('login correcto: los fallos se limpian', rReset.allowed)

  const rOtherUser = await checkLoginAllowed(ip, 'otro-usuario')
  check('otro usuario con la misma IP: no le afectan los fallos ajenos', rOtherUser.allowed)

  const rOtherIp = await checkLoginAllowed('198.51.100.7', user)
  check('el mismo usuario desde otra IP: no bloqueado', rOtherIp.allowed)

  console.log(`\n=======================================\nRESULTADO: ${passed} pasan, ${failed} fallan\n=======================================`)
  if (failed > 0) process.exit(1)
}

main()
  .catch((e) => {
    console.error('✗ Error inesperado:', e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
