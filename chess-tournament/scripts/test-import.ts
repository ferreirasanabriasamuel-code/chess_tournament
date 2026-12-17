// ---------------------------------------------------------------------------
// Pruebas del sistema de importación PGN: storeGame (transacciones y
// duplicados), reparseGame (errores, multi-partida, integridad del original)
// y setMoveClassification (valores válidos/inválidos, atomicidad).
//
// Se ejecuta contra una base de datos TEMPORAL:
//   DATABASE_URL=file:./db/test-import.db npx prisma db push
//   DATABASE_URL=file:./db/test-import.db npm run test:import
// ---------------------------------------------------------------------------

import { PrismaClient } from '@prisma/client'
import { parsePgn, pgnHash, type ParsedMove } from '../src/lib/pgn/parser'
import { storeGame, reparseGame, setMoveClassification } from '../src/lib/import'

const url = process.env.DATABASE_URL ?? ''
if (!url.includes('test-import')) {
  console.error('✗ Este script debe apuntar a una base de datos de prueba (DATABASE_URL con "test-import").')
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

const PGN_A = `[Event "Prueba A"]
[Site "Laboratorio"]
[Date "2026.01.10"]
[White "Jugadora Blanca"]
[Black "Jugador Negro"]
[Result "1-0"]

1. e4 {De libro} e5 {De libro} 2. Nf3 {De libro} Nc6 3. Bb5 a6?! {Imprecisión temprana} 4. Ba4 Nf6 5. O-O b5 1-0`

const PGN_B = `[Event "Prueba B"]
[Site "Laboratorio"]
[Date "2026.02.11"]
[White "Blancas B"]
[Black "Negras B"]
[Result "1-0"]

1. d4 {Excelente} d5 2. c4 e6 3. Nc3 Nf6 4. Bg5 Be7 1-0`

// 2. Kd7 es ilegal: el peón de d7 sigue en su casilla
const PGN_ILEGAL = `[Event "Ilegal"]
[White "A"]
[Black "B"]
[Result "*"]

1. e4 e5 2. Ke2 Kd7 *`

const PGN_MULTI = `${PGN_A}\n\n${PGN_B}`

async function gameCount() {
  return prisma.game.count()
}
function classificationsOf(movesJson: string): Array<string | null> {
  const data = JSON.parse(movesJson) as { moves: ParsedMove[] }
  return data.moves.map((m) => m.classification ?? null)
}

async function main() {
  // Limpieza inicial: el script debe poder ejecutarse varias veces
  await prisma.notableMove.deleteMany({})
  await prisma.game.deleteMany({})
  await prisma.tournament.deleteMany({})
  await prisma.encounter.deleteMany({})
  await prisma.adminUser.deleteMany({})

  console.log('\n=== storeGame ===')

  const parsedA = parsePgn(PGN_A)
  const r1 = await storeGame({ parsed: parsedA[0], rawPgn: PGN_A })
  check('partida válida se guarda', r1.ok && typeof r1.gameId === 'number')
  const idA = r1.gameId!
  check(
    'jugadas destacadas derivadas de anotaciones (4 en PGN A)',
    (await prisma.notableMove.count({ where: { gameId: idA } })) === 4
  )

  const r2 = await storeGame({ parsed: parsedA[0], rawPgn: PGN_A })
  check('PGN idéntico se rechaza como duplicado', !r2.ok && r2.duplicate === true)

  const before = await gameCount()
  const r3 = await storeGame({ parsed: parsePgn(PGN_B)[0], rawPgn: PGN_B, encounterId: 99999 })
  check(
    'enfrentamiento inexistente se rechaza SIN crear la partida (rollback)',
    !r3.ok && !r3.duplicate && (await gameCount()) === before,
    `juegos: ${before} → ${await gameCount()}`
  )
  const r4 = await storeGame({ parsed: parsePgn(PGN_B)[0], rawPgn: PGN_B, tournamentId: 99999 })
  check(
    'torneo inexistente se rechaza SIN crear la partida',
    !r4.ok && (await gameCount()) === before
  )
  const r5 = await storeGame({ parsed: parsePgn(PGN_B)[0], rawPgn: PGN_B, isFinal: true })
  check('isFinal sin torneo se rechaza', !r5.ok)

  // --- reparseGame ---
  console.log('\n=== reparseGame ===')
  const gameBefore = await prisma.game.findUniqueOrThrow({ where: { id: idA } })
  const hashBefore = pgnHash(gameBefore.pgnOriginal)

  const r6 = await reparseGame(idA, PGN_ILEGAL)
  check('PGN con jugada ilegal se rechaza', !r6.ok, r6.error)
  const g6 = await prisma.game.findUniqueOrThrow({ where: { id: idA } })
  check(
    'el PGN original permanece intacto tras el rechazo',
    g6.pgnOriginal === gameBefore.pgnOriginal && pgnHash(g6.pgnOriginal) === hashBefore
  )

  const r7 = await reparseGame(idA, PGN_MULTI)
  check('PGN con varias partidas se rechaza con mensaje claro', !r7.ok && /partidas/.test(r7.error ?? ''), r7.error)

  const r8 = await reparseGame(idA, PGN_B)
  check('PGN válido sustituye correctamente', r8.ok, r8.error)
  const g8 = await prisma.game.findUniqueOrThrow({ where: { id: idA } })
  check('el PGN sustituido quedó guardado', g8.pgnOriginal === PGN_B)
  check(
    'jugadas destacadas regeneradas (1 en PGN B)',
    (await prisma.notableMove.count({ where: { gameId: idA } })) === 1
  )

  // --- setMoveClassification ---
  console.log('\n=== setMoveClassification ===')
  const movesBefore = classificationsOf(g8.moves)

  const r9 = await setMoveClassification(idA, 1, 'masterclass')
  check('clasificación inválida se rechaza', !r9.ok && /no válida/.test(r9.error ?? ''), r9.error)
  const g9 = await prisma.game.findUniqueOrThrow({ where: { id: idA } })
  check('el JSON de movimientos no cambió con el valor inválido', classificationsOf(g9.moves).join() === movesBefore.join())

  const r10 = await setMoveClassification(idA, 1, 'blunder')
  check('clasificación válida (blunder) se aplica', r10.ok)
  const g10 = await prisma.game.findUniqueOrThrow({ where: { id: idA } })
  check('el JSON refleja la clasificación manual', classificationsOf(g10.moves)[0] === 'blunder')
  const nm10 = await prisma.notableMove.findFirst({ where: { gameId: idA, ply: 1 } })
  check('la fila NotableMove quedó actualizada', nm10?.classification === 'blunder')

  const r11 = await setMoveClassification(idA, 1, null)
  check('eliminar la clasificación (null) se admite', r11.ok)
  const nm11 = await prisma.notableMove.findFirst({ where: { gameId: idA, ply: 1 } })
  check('la fila NotableMove se eliminó', nm11 === null)
  const g11 = await prisma.game.findUniqueOrThrow({ where: { id: idA } })
  check('el JSON refleja la eliminación', classificationsOf(g11.moves)[0] === null)

  const r12 = await setMoveClassification(idA, 999, 'blunder')
  check('media-jugada inexistente se rechaza', !r12.ok)

  console.log(`\n=======================================\nRESULTADO: ${passed} pasan, ${failed} fallan\n=======================================`)
  if (failed > 0) process.exit(1)
}

main()
  .catch((e) => {
    console.error('✗ Error inesperado:', e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
