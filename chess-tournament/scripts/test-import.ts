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
import { storeGame, reparseGame, setMoveClassification, syncNotableMoves } from '../src/lib/import'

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

  // --- Escenarios de clasificación de jugadas (flujo completo) ---
  console.log('\n=== Clasificaciones: almacenamiento, asociación y no invención ===')

  // PGN con clasificaciones por comentario + anotaciones tradicionales
  const PGN_CLS = `[Event "Prueba CLS"]
[White "W"]
[Black "B"]
[Result "1-0"]

1. e4 {Brillante} e5?! {Imprecisión temprana} 2. Nf3 {Best move} Nc6?? {Blunder. El caballo estaba clavado} 3. Bb5 a6 4. Ba4 Nf6 1-0`
  const rCls = await storeGame({ parsed: parsePgn(PGN_CLS)[0], rawPgn: PGN_CLS })
  check('partida con clasificaciones se guarda', rCls.ok, rCls.error)
  const idCls = rCls.gameId!
  const nmCls = await prisma.notableMove.findMany({ where: { gameId: idCls }, orderBy: { ply: 'asc' } })
  check('4 filas NotableMove (una por media-jugada clasificada)', nmCls.length === 4, `got ${nmCls.length}`)
  check(
    'asociación exacta: ply 1 = e4 (blancas, brilliant, san e4)',
    nmCls[0]?.ply === 1 && nmCls[0]?.color === 'white' && nmCls[0]?.classification === 'brilliant' && nmCls[0]?.san === 'e4',
    JSON.stringify(nmCls[0] ?? null)
  )
  check(
    'asociación exacta: ply 2 = e5?! (negras, inaccuracy)',
    nmCls[1]?.ply === 2 && nmCls[1]?.color === 'black' && nmCls[1]?.classification === 'inaccuracy',
    JSON.stringify(nmCls[1] ?? null)
  )
  check(
    'asociación exacta: ply 4 = Nc6?? (negras, blunder)',
    nmCls[3]?.ply === 4 && nmCls[3]?.color === 'black' && nmCls[3]?.classification === 'blunder' && nmCls[3]?.san === 'Nc6',
    JSON.stringify(nmCls[3] ?? null)
  )
  check('ply 3 (Nf3) es best (blancas) y no se desplaza', nmCls[2]?.ply === 3 && nmCls[2]?.color === 'white' && nmCls[2]?.classification === 'best', JSON.stringify(nmCls[2] ?? null))
  const gCls = await prisma.game.findUniqueOrThrow({ where: { id: idCls } })
  const clsMoves = JSON.parse(gCls.moves) as { moves: ParsedMove[] }
  check('el glifo "??" de Nc6 se conserva junto a la clasificación (JSON)', clsMoves.moves[3].sanGlyph === '??' && clsMoves.moves[3].classification === 'blunder')
  check('ninguna media-jugada sin clasificación la recibe por contagio', clsMoves.moves[4].classification === undefined && clsMoves.moves[5].classification === undefined)

  // PGN con SOLO anotaciones tradicionales (NAG): no debe inventar clasificaciones
  const PGN_NAG = `[Event "Prueba NAG"]
[White "W"]
[Black "B"]
[Result "1/2-1/2"]

1. e4 $1 e5 $1 2. Nf3 $5 Nc6 $6 3. Bb5 $3 a6 $2 4. Ba4 Nf6 5. O-O Be7 1/2-1/2`
  const rNag = await storeGame({ parsed: parsePgn(PGN_NAG)[0], rawPgn: PGN_NAG })
  check('partida con solo NAG se guarda', rNag.ok, rNag.error)
  const idNag = rNag.gameId!
  check(
    'sin clasificaciones: 0 filas NotableMove (no se inventan indicadores)',
    (await prisma.notableMove.count({ where: { gameId: idNag } })) === 0
  )
  const gNag = await prisma.game.findUniqueOrThrow({ where: { id: idNag } })
  const nagMoves = (JSON.parse(gNag.moves) as { moves: ParsedMove[] }).moves
  check('los NAG quedan guardados para mostrar el símbolo', nagMoves[0].nags.includes(1) && nagMoves[4].nags.includes(3))
  check('ninguna media-jugada del PGN NAG queda clasificada', nagMoves.every((m) => m.classification === undefined))

  // Clasificación manual marcada como 'manual' y conservada al sustituir el PGN
  const r13 = await setMoveClassification(idNag, 1, 'brilliant')
  check('clasificación manual se aplica', r13.ok, r13.error)
  const g13 = await prisma.game.findUniqueOrThrow({ where: { id: idNag } })
  const m13 = (JSON.parse(g13.moves) as { moves: ParsedMove[] }).moves[0]
  check('la clasificación manual queda marcada con fuente "manual"', m13.classification === 'brilliant' && m13.classificationSource === 'manual', `${m13.classification}/${m13.classificationSource}`)
  // Sustituir el PGN por el mismo contenido renumerado (simula re-análisis)
  const PGN_NAG2 = PGN_NAG.replace('"Prueba NAG"', '"Prueba NAG v2"')
  const r14 = await reparseGame(idNag, PGN_NAG2)
  check('re-sustitución del PGN funciona', r14.ok, r14.error)
  const g14 = await prisma.game.findUniqueOrThrow({ where: { id: idNag } })
  const m14 = (JSON.parse(g14.moves) as { moves: ParsedMove[] }).moves[0]
  check('la clasificación manual sobrevive a la sustitución de PGN', m14.classification === 'brilliant' && m14.classificationSource === 'manual', `${m14.classification}/${m14.classificationSource}`)
  check('la fila NotableMove refleja la clasificación manual conservada', (await prisma.notableMove.findFirst({ where: { gameId: idNag, ply: 1 } }))?.classification === 'brilliant')

  // syncNotableMoves: reconstruye la tabla desde el JSON
  await prisma.notableMove.deleteMany({ where: { gameId: idCls } })
  const sync1 = await syncNotableMoves(idCls)
  check('syncNotableMoves reconstruye las filas desde el JSON', sync1.ok && sync1.count === 4, JSON.stringify(sync1))
  const syncRows = await prisma.notableMove.findMany({ where: { gameId: idCls }, orderBy: { ply: 'asc' } })
  check('las filas reconstruidas conservan la asociación (ply/color/san)', syncRows[0]?.san === 'e4' && syncRows[0]?.color === 'white' && syncRows[2]?.classification === 'best' && syncRows[3]?.classification === 'blunder', JSON.stringify(syncRows.map((r) => [r.ply, r.san, r.classification])))
  const sync2 = await syncNotableMoves(idNag)
  check('syncNotableMoves con 0 clasificaciones deja la tabla vacía (no inventa)', sync2.ok && sync2.count === 1 && (await prisma.notableMove.count({ where: { gameId: idNag } })) === 1, JSON.stringify(sync2))

  console.log(`\n=======================================\nRESULTADO: ${passed} pasan, ${failed} fallan\n=======================================`)
  if (failed > 0) process.exit(1)
}

main()
  .catch((e) => {
    console.error('✗ Error inesperado:', e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
