// ---------------------------------------------------------------------------
// Semilla de la base de datos de Supabase (versión principal del torneo):
//  1. Las ocho divisiones (idempotente).
//  2. La partida oficial del torneo: TokaiTeio16 vs. samuk_xx (Chess.com,
//     15/12/2026, 15 min, victoria de TokaiTeio16 por tiempo). Se importa
//     intacta desde su PGN original; el hash anti-duplicados la hace
//     idempotente (si ya está en la base, no se toca).
//  3. Su trabajo de análisis queda EN COLA (AnalysisJob pending): lo ejecuta
//     el worker de GitHub Actions (Stockfish WASM, profundidad fija 10).
//     La semilla NO instala ni ejecuta el motor — la analyzed la deja el
//     worker. Ejecutar la semilla sobre una base existente NO borra nada.
//
// El administrador ya NO se crea aquí: las cuentas viven en Supabase Auth y
// se activan con un registro en AdminProfile (ver docs/SUPABASE.md §Primer
// administrador).
//
// Uso:  DATABASE_URL="postgresql://…" npx tsx prisma/seed.ts
// ---------------------------------------------------------------------------

import { PrismaClient } from '@prisma/client'
import { parsePgn, pgnHash } from '../src/lib/pgn/parser'
import { storeGame } from '../src/lib/import'

const prisma = new PrismaClient()

const DIVISIONS = [
  { code: 'C1A', categoryNumber: 1, divisionLetter: 'A', name: 'Categoría N° 1 — División A', shortName: '1A', description: 'Máximo nivel competitivo de la comunidad.', sortOrder: 1 },
  { code: 'C1B', categoryNumber: 1, divisionLetter: 'B', name: 'Categoría N° 1 — División B', shortName: '1B', description: 'Segundo grupo del máximo nivel competitivo.', sortOrder: 2 },
  { code: 'C2A', categoryNumber: 2, divisionLetter: 'A', name: 'Categoría N° 2 — División A', shortName: '2A', description: 'Nivel intermedio-avanzado.', sortOrder: 3 },
  { code: 'C2B', categoryNumber: 2, divisionLetter: 'B', name: 'Categoría N° 2 — División B', shortName: '2B', description: 'Segundo grupo del nivel intermedio-avanzado.', sortOrder: 4 },
  { code: 'C3A', categoryNumber: 3, divisionLetter: 'A', name: 'Categoría N° 3 — División A', shortName: '3A', description: 'Nivel intermedio.', sortOrder: 5 },
  { code: 'C3B', categoryNumber: 3, divisionLetter: 'B', name: 'Categoría N° 3 — División B', shortName: '3B', description: 'Segundo grupo del nivel intermedio.', sortOrder: 6 },
  { code: 'C4A', categoryNumber: 4, divisionLetter: 'A', name: 'Categoría N° 4 — División A', shortName: '4A', description: 'Nivel principiante.', sortOrder: 7 },
  { code: 'C4B', categoryNumber: 4, divisionLetter: 'B', name: 'Categoría N° 4 — División B', shortName: '4B', description: 'Segundo grupo del nivel principiante.', sortOrder: 8 },
]

// ---------------------------------------------------------------------------
// Partida oficial del torneo — PGN original intacto. El PGN no trae
// evaluaciones ni clasificaciones: las calcula el worker (Stockfish) con
// evaluaciones REALES; nada se inventa.
// ---------------------------------------------------------------------------
const PARTIDA_OFICIAL_PGN = `[Event "TokaiTeio16 vs. samuk_xx"]
[Site "Chess.com"]
[Date "2026-12-15"]
[White "TokaiTeio16"]
[Black "samuk_xx"]
[Result "1-0"]
[WhiteElo "1527"]
[BlackElo "583"]
[TimeControl "900"]
[Termination "Victoria de TokaiTeio16 por tiempo"]

1. e4 d6 2. c4 Nf6 3. Nc3 c6 4. d4 Qa5 5. Bd3 e5 6. d5 Be7 7. Nf3 Bg4 8. h3 Bh5
9. O-O O-O 10. Be2 Nbd7 11. Bd2 Qc7 12. Nxe5 Bxe2 13. Qxe2 Nxe5 14. f4 Ned7 15.
f5 Qb6+ 16. Be3 Nc5 17. Rab1 Qc7 18. Bxc5 dxc5 19. Rfd1 Qe5 20. dxc6 bxc6 21. g4
Qg3+ 22. Qg2 Qxg2+ 23. Kxg2 h6 24. Kf3 Rfd8 25. e5 Nd7 26. Kf4 Bg5+ 27. Kg3 Nxe5
28. b3 Rd3+ 29. Rxd3 Nxd3 30. h4 Bf6 31. Ne4 Be5+ 32. Kf3 Bc7 33. Ke3 Ne5 34.
Nxc5 Nxg4+ 35. Kf3 Ne5+ 36. Ke4 Ng4 37. Rg1 Nf2+ 38. Ke3 Bh2 39. Rg2 Nd1+ 40.
Kd2 Rd8+ 41. Ke2 Bd6 42. Nb7 Nc3+ 43. Kf3 Rd7 44. Rd2 Rxb7 45. Rxd6 Nxa2 46.
Rxc6 Rxb3+ 47. Kf4 Rc3 48. Ke5 Nb4 49. Rc8+ Kh7 50. Kd4 Rh3 51. Kc5 Nd3+ 52. Kb5
Rxh4 53. c5 Ne5 54. Ra8 Rh5 55. c6 Nxc6 56. Kxc6 Rxf5 57. Rxa7 h5 58. Kd6 f6 59.
Ra1 Rf2 60. Ke6 Re2+ 61. Kf7 Re5 62. Rh1 Kh6 63. Rg1 h4 64. Rxg7 h3 65. Rg1 Rh5
66. Kxf6 h2 67. Rh1 Rh4 68. Kf5 Kh5 69. Ke5 Rh3 70. Kf4 Kh4 71. Kf5 Kg3 72. Ke4
Kg2 73. Ra1 1-0`

async function main() {
  // 1. Divisiones (idempotente)
  for (const d of DIVISIONS) {
    await prisma.division.upsert({
      where: { code: d.code },
      update: { name: d.name, shortName: d.shortName, categoryNumber: d.categoryNumber, divisionLetter: d.divisionLetter, sortOrder: d.sortOrder },
      create: d,
    })
  }
  console.log(`✓ Divisiones: ${DIVISIONS.length} aseguradas`)

  // 2. Partida oficial (idempotente por pgnHash: si ya está, no se duplica)
  const hash = await pgnHash(PARTIDA_OFICIAL_PGN)
  const existingGame = await prisma.game.findUnique({ where: { pgnHash: hash } })
  let officialGameId = existingGame?.id
  if (existingGame) {
    console.log(`✓ Partida oficial ya presente: ${existingGame.white} vs. ${existingGame.black} (id ${existingGame.id})`)
  } else {
    const parsed = parsePgn(PARTIDA_OFICIAL_PGN)
    if (parsed.length !== 1 || parsed[0].moves.length === 0 || parsed[0].errors.length > 0) {
      throw new Error(`El PGN de la partida oficial no es válido: ${parsed[0]?.errors?.join(' · ') ?? 'sin movimientos'}`)
    }
    const result = await storeGame({ parsed: parsed[0], rawPgn: PARTIDA_OFICIAL_PGN })
    if (!result.ok || !result.gameId) {
      throw new Error(`No se pudo guardar la partida oficial: ${result.error}`)
    }
    officialGameId = result.gameId
    console.log(`✓ Partida oficial importada: TokaiTeio16 vs. samuk_xx (id ${result.gameId}, ${parsed[0].moves.length} medias jugadas)`)
  }

  // 3. Trabajo de análisis en cola (lo ejecuta el worker de GitHub Actions).
  //    Idempotente: si ya hay un trabajo activo para esta partida, no se crea otro.
  if (officialGameId != null) {
    const g = await prisma.game.findUnique({ where: { id: officialGameId } })
    if (g && g.analysisStatus === 'none') {
      await prisma.game.update({ where: { id: officialGameId }, data: { analysisStatus: 'pending' } })
    }
    const activeJob = await prisma.analysisJob.findFirst({
      where: { gameId: officialGameId, status: { in: ['pending', 'running'] } },
    })
    if (!activeJob) {
      await prisma.analysisJob.create({
        data: { gameId: officialGameId, status: 'pending', total: (g?.plyCount ?? 0) + 1 },
      })
      console.log('→ Trabajo de análisis creado (pending): el worker de GitHub Actions lo ejecutará (workflow «Análisis Stockfish», barrido periódico ≤ 30 min o disparo manual).')
    } else {
      console.log(`✓ Ya hay un trabajo de análisis activo (id ${activeJob.id}, estado ${activeJob.status})`)
    }
  }

  console.log('\nSemilla completada.')
  console.log('Recuerda: el administrador se crea en Supabase Auth + AdminProfile (docs/SUPABASE.md).')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
