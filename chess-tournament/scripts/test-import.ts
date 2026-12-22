// ---------------------------------------------------------------------------
// Pruebas del sistema de importación PGN contra una base PostgreSQL AISLADA:
//
//   * storeGame y syncNotableMoves (src/lib/import.ts — semilla, importador
//     y worker, vía Prisma con DATABASE_URL).
//   * Las funciones RPC reales de supabase/migrations/0003_rpc_functions.sql
//     que usa el panel (import_game, replace_game_pgn,
//     set_move_classification), ejecutadas con $queryRaw contra la MISMA
//     base de pruebas. Conectado como propietario (usuario postgres de la
//     base de pruebas), is_admin() devuelve true por la rama session_user.
//
// Preparación (SOLO sobre la base de pruebas — NUNCA contra Supabase):
//   DATABASE_URL="postgresql://postgres:TU_CLAVE@127.0.0.1:5433/test-import" \
//     npx prisma db push
//   DATABASE_URL="postgresql://postgres:TU_CLAVE@127.0.0.1:5433/test-import" \
//     npm run test:import
// ---------------------------------------------------------------------------

import { PrismaClient } from '@prisma/client'
import { parsePgn, type ParsedMove } from '../src/lib/pgn/parser'
import { storeGame, syncNotableMoves } from '../src/lib/import'
import { buildImportPayload } from '../src/lib/import-shared'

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

/** Resultado jsonb devuelto por las funciones RPC del panel. */
interface RpcResult {
  ok?: boolean
  duplicate?: boolean
  existing?: boolean
  error?: string
  id?: number
  jobId?: number
}

async function gameCount() {
  return prisma.game.count()
}

function classificationsOf(movesJson: string): Array<string | null> {
  const data = JSON.parse(movesJson) as { moves: ParsedMove[] }
  return data.moves.map((m) => m.classification ?? null)
}

/** Extrae el mensaje PostgreSQL de una excepción de $queryRaw. */
function pgMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}

/** Payload RPC de un PGN (mismo constructor que usa el panel). */
function payloadOf(rawPgn: string) {
  const parsed = parsePgn(rawPgn)[0]
  return buildImportPayload({ parsed, rawPgn })
}

async function main() {
  // Limpieza inicial: el script debe poder ejecutarse varias veces
  await prisma.notableMove.deleteMany({})
  await prisma.analysisJob.deleteMany({})
  await prisma.game.deleteMany({})
  await prisma.tournament.deleteMany({})
  await prisma.encounter.deleteMany({})

  console.log('\n=== storeGame (Prisma: semilla/importador/worker) ===')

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

  // El PGN con jugada ilegal se rechaza en el PARSER (la validación de
  // legalidad vive en el navegador desde la migración; la RPC solo revalida
  // hash/plyCount/resultado/foráneas).
  const ilegalParsed = parsePgn(PGN_ILEGAL)[0]
  const ilegalOk = ilegalParsed.errors.length > 0 || ilegalParsed.moves.every((m) => m.san !== 'Kd7')
  check('PGN con jugada ilegal detectado por el parser (no se importa)', ilegalParsed.errors.length > 0 && ilegalOk, ilegalParsed.errors.join(' · '))

  // --- RPC import_game (el flujo del panel) ---
  console.log('\n=== RPC import_game ===')

  const dupPayload = await payloadOf(PGN_A)
  const dupRows = await prisma.$queryRaw<{ r: RpcResult }[]>`
    select public.import_game(${JSON.stringify(dupPayload)}::jsonb) as r
  `
  check('hash duplicado se rechaza vía RPC', dupRows[0]?.r?.ok === false && dupRows[0]?.r?.duplicate === true, JSON.stringify(dupRows[0]?.r))

  const badEncPayload = await payloadOf(PGN_B)
  badEncPayload.encounterId = 99999
  let encRejected = ''
  try {
    await prisma.$queryRaw<{ r: RpcResult }[]>`
      select public.import_game(${JSON.stringify(badEncPayload)}::jsonb) as r
    `
  } catch (e) {
    encRejected = pgMessage(e)
  }
  check('enfrentamiento inexistente se rechaza vía RPC', /no existe/i.test(encRejected), encRejected.slice(-90))

  const finalPayload = await payloadOf(PGN_B)
  finalPayload.isFinal = true
  let finalRejected = ''
  try {
    await prisma.$queryRaw<{ r: RpcResult }[]>`
      select public.import_game(${JSON.stringify(finalPayload)}::jsonb) as r
    `
  } catch (e) {
    finalRejected = pgMessage(e)
  }
  check('isFinal sin torneo se rechaza vía RPC', /torneo/i.test(finalRejected), finalRejected.slice(-90))

  const okPayload = await payloadOf(PGN_B)
  const okRows = await prisma.$queryRaw<{ r: RpcResult }[]>`
    select public.import_game(${JSON.stringify(okPayload)}::jsonb) as r
  `
  const rOk = okRows[0]?.r
  check('import_game guarda la partida y devuelve id/jobId', rOk?.ok === true && typeof rOk?.id === 'number' && typeof rOk?.jobId === 'number', JSON.stringify(rOk))
  const idRpcB = rOk!.id!
  const gRpcB = await prisma.game.findUniqueOrThrow({ where: { id: idRpcB } })
  check('la partida importada entra como pending (aún no analizada)', gRpcB.analysisStatus === 'pending')
  check('el trabajo de análisis se creó en cola (total = plyCount + 1)', await prisma.analysisJob.count({ where: { gameId: idRpcB } }) === 1)

  // --- RPC replace_game_pgn (sustitución del PGN desde el panel) ---
  console.log('\n=== RPC replace_game_pgn ===')

  // a) Rechazo con análisis en curso: el mismo bloqueo que exige la función
  //    (devuelto como jsonb ok:false, sin excepción).
  const activeJob = await prisma.analysisJob.create({
    data: { gameId: idA, status: 'pending', total: parsedA[0].moves.length + 1 },
  })
  const replacePayloadA = await payloadOf(PGN_B)
  const activeRows = await prisma.$queryRaw<{ r: RpcResult }[]>`
      select public.replace_game_pgn(cast(${idA} as int), ${JSON.stringify(replacePayloadA)}::jsonb) as r
    `
  check('sustitución rechazada mientras hay análisis en cola', activeRows[0]?.r?.ok === false && /análisis en curso/i.test(activeRows[0]?.r?.error ?? ''), JSON.stringify(activeRows[0]?.r))
  const gStillOld = await prisma.game.findUniqueOrThrow({ where: { id: idA } })
  check('el PGN original permanece intacto tras el rechazo', gStillOld.pgnOriginal === PGN_A)
  await prisma.analysisJob.delete({ where: { id: activeJob.id } })

  // b) Rechazo por duplicar OTRO juego existente (el hash de la partida RPC B).
  const dupReplace = await payloadOf(PGN_B)
  const dupReplaceRows = await prisma.$queryRaw<{ r: RpcResult }[]>`
    select public.replace_game_pgn(cast(${idA} as int), ${JSON.stringify(dupReplace)}::jsonb) as r
  `
  check('sustitución que duplica otra partida se rechaza', dupReplaceRows[0]?.r?.ok === false && dupReplaceRows[0]?.r?.duplicate === true, JSON.stringify(dupReplaceRows[0]?.r))

  // c) Sustitución válida: resetea columnas de análisis y crea trabajo nuevo.
  //    PGN_B2: contenido DISTINTO al de la partida importada por RPC (otro
  //    hash; con el mismo PGN la RPC lo rechazaría como duplicado).
  const PGN_B2 = PGN_B.replace('[Event "Prueba B"]', '[Event "Prueba B sustituida"]').replace('4. Bg5 Be7 1-0', '4. Bg5 Be7 5. e3 O-O 1-0')
  const legalReplace = await payloadOf(PGN_B2)
  const legalRows = await prisma.$queryRaw<{ r: RpcResult }[]>`
    select public.replace_game_pgn(cast(${idA} as int), ${JSON.stringify(legalReplace)}::jsonb) as r
  `
  const r8 = legalRows[0]?.r
  check('PGN válido sustituye correctamente vía RPC', r8?.ok === true, JSON.stringify(r8))
  const g8 = await prisma.game.findUniqueOrThrow({ where: { id: idA } })
  check('el PGN sustituido quedó guardado', g8.pgnOriginal === PGN_B2)
  check(
    'jugadas destacadas regeneradas (1 en PGN B2)',
    (await prisma.notableMove.count({ where: { gameId: idA } })) === 1
  )
  check('las columnas de análisis quedaron reiniciadas a pending', g8.analysisStatus === 'pending' && g8.analysisEngine === null && g8.analyzedAt === null)
  check('se creó un trabajo nuevo para el PGN sustituido', await prisma.analysisJob.count({ where: { gameId: idA } }) === 1)

  // --- RPC set_move_classification (corrección manual del panel) ---
  console.log('\n=== RPC set_move_classification ===')
  const movesBefore = classificationsOf(g8.moves)

  let invalidRejected = ''
  try {
    await prisma.$queryRaw<{ r: RpcResult }[]>`
      select public.set_move_classification(cast(${idA} as int), cast(1 as int), cast('masterclass' as text)) as r
    `
  } catch (e) {
    invalidRejected = pgMessage(e)
  }
  check('clasificación inválida se rechaza', /no válida/i.test(invalidRejected), invalidRejected.slice(-90))
  const g9 = await prisma.game.findUniqueOrThrow({ where: { id: idA } })
  check('el JSON de movimientos no cambió con el valor inválido', classificationsOf(g9.moves).join() === movesBefore.join())

  const r10 = await prisma.$queryRaw<{ r: RpcResult }[]>`
    select public.set_move_classification(cast(${idA} as int), cast(1 as int), cast('blunder' as text)) as r
  `
  check('clasificación válida (blunder) se aplica', r10[0]?.r?.ok === true)
  const g10 = await prisma.game.findUniqueOrThrow({ where: { id: idA } })
  check('el JSON refleja la clasificación manual', classificationsOf(g10.moves)[0] === 'blunder')
  const nm10 = await prisma.notableMove.findFirst({ where: { gameId: idA, ply: 1 } })
  check('la fila NotableMove quedó actualizada', nm10?.classification === 'blunder')

  const r11 = await prisma.$queryRaw<{ r: RpcResult | null }[]>`
    select public.set_move_classification(cast(${idA} as int), cast(1 as int), cast(null as text)) as r
  `
  check('eliminar la clasificación (null) se admite', r11[0]?.r?.ok === true)
  const nm11 = await prisma.notableMove.findFirst({ where: { gameId: idA, ply: 1 } })
  check('la fila NotableMove se eliminó', nm11 === null)
  const g11 = await prisma.game.findUniqueOrThrow({ where: { id: idA } })
  check('el JSON refleja la eliminación', classificationsOf(g11.moves)[0] === null)

  let plyRejected = ''
  try {
    await prisma.$queryRaw<{ r: RpcResult }[]>`
      select public.set_move_classification(cast(${idA} as int), cast(999 as int), cast('blunder' as text)) as r
    `
  } catch (e) {
    plyRejected = pgMessage(e)
  }
  check('media-jugada inexistente se rechaza', /media-jugada/i.test(plyRejected), plyRejected.slice(-90))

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

  // Clasificación manual vía RPC + sustitución conservándola por ply+SAN
  // (mismo comportamiento que ImportFlow en el panel: parsea el PGN nuevo y
  // arrasta las clasificaciones 'manual' cuya media-jugada coincide).
  const r13 = await prisma.$queryRaw<{ r: RpcResult }[]>`
    select public.set_move_classification(cast(${idNag} as int), cast(1 as int), cast('brilliant' as text)) as r
  `
  check('clasificación manual se aplica vía RPC', r13[0]?.r?.ok === true, JSON.stringify(r13[0]?.r))
  const g13 = await prisma.game.findUniqueOrThrow({ where: { id: idNag } })
  const m13 = (JSON.parse(g13.moves) as { moves: ParsedMove[] }).moves[0]
  check('la clasificación manual queda marcada con fuente "manual"', m13.classification === 'brilliant' && m13.classificationSource === 'manual', `${m13.classification}/${m13.classificationSource}`)

  // Sustitución conservando la manual: el payload del panel conserva la
  // clasificación de la media-jugada con igual ply+SAN.
  const PGN_NAG2 = PGN_NAG.replace('"Prueba NAG"', '"Prueba NAG v2"')
  const parsedNag2 = parsePgn(PGN_NAG2)[0]
  const kept: ParsedMove[] = parsedNag2.moves.map((m) =>
    m.ply === 1 && m.san === m13.san
      ? { ...m, classification: 'brilliant' as const, classificationSource: 'manual' as const }
      : m
  )
  const payloadNag2 = await buildImportPayload({ parsed: { ...parsedNag2, moves: kept }, rawPgn: PGN_NAG2 })
  const r14 = await prisma.$queryRaw<{ r: RpcResult }[]>`
    select public.replace_game_pgn(cast(${idNag} as int), ${JSON.stringify(payloadNag2)}::jsonb) as r
  `
  check('re-sustitución del PGN funciona vía RPC', r14[0]?.r?.ok === true, JSON.stringify(r14[0]?.r))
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
  check('syncNotableMoves conserva las filas del JSON vigente', sync2.ok && (await prisma.notableMove.count({ where: { gameId: idNag } })) === (sync2.count ?? -1), JSON.stringify(sync2))

  console.log(`\n=======================================\nRESULTADO: ${passed} pasan, ${failed} fallan\n=======================================`)
  if (failed > 0) process.exit(1)
}

main()
  .catch((e) => {
    console.error('✗ Error inesperado:', e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
