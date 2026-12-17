// ---------------------------------------------------------------------------
// Semilla de la base de datos:
//  1. Las ocho divisiones (idempotente).
//  2. Usuario administrador (ADMIN_USERNAME / ADMIN_PASSWORD del .env).
//  3. Con --demo: datos de demostración marcados con isDemo (fáciles de
//     borrar desde el panel). Son partidas históricas reales (dominio
//     público) con anotaciones de ejemplo para probar todas las funciones.
//
// Uso:  npm run seed          → divisiones + admin
//       npm run seed:demo     → además, datos de demostración
// ---------------------------------------------------------------------------

import { PrismaClient } from '@prisma/client'
import { hashPassword, validatePasswordStrength } from '../src/lib/password'
import { parsePgn, pgnHash } from '../src/lib/pgn/parser'
import { storeGame } from '../src/lib/import'
import { sortKeyFromDate } from '../src/lib/format'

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
// Datos de demostración — partidas históricas reales (dominio público),
// anotadas para probar cada formato y clasificación. Todo marcado isDemo.
// ---------------------------------------------------------------------------

const DEMO_GAMES: Array<{ pgn: string; tournamentKey: string; encounterKey?: string; isFinal?: boolean; divisionCode: string }> = [
  {
    divisionCode: 'C1A',
    tournamentKey: 'demo-magistral',
    isFinal: true,
    pgn: `[Event "DEMO — Torneo Magistral"]
[Site "París (demo)"]
[Date "1858.10.21"]
[Round "?"]
[White "Paul Morphy"]
[Black "Duque de Brunswick y Conde Isouard"]
[Result "1-0"]
[ECO "C41"]
[Opening "Philidor Defence"]

1. e4 {De libro} e5 2. Nf3 {De libro} d6 3. d4 {Excelente} Bg4?! {Imprecisión: el alfil queda expuesto} 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3! {Buena jugada: presión inmediata sobre f7 y b7} Qe7 8. Nc3 c6 9. Bg5 {Excelente} b5 10. Nxb5!! {Brillante} cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7! {Gran jugada} Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+!! {Brillante} Nxb8 17. Rd8# 1-0`,
  },
  {
    divisionCode: 'C1A',
    tournamentKey: 'demo-inmortal',
    encounterKey: 'demo-enc-1',
    isFinal: true,
    pgn: `[Event "DEMO — Torneo Inmortal"]
[Site "Londres (demo)"]
[Date "1851.06.21"]
[Round "?"]
[White "Adolf Anderssen"]
[Black "Lionel Kieseritzky"]
[Result "1-0"]
[ECO "C33"]
[Opening "King's Gambit Accepted, Bishop's Gambit"]

1. e4 $1 e5 $1 2. f4 $5 exf4 $6 3. Bc4 $1 Qh4+ $2 4. Kf1 $1 b5 $6 5. Bxb5 $3 Nf6 $1 6. Nf3 $5 Qh6 $2 7. d3 $1 Nh5 $6 8. Nh4 $5 Qg5 $2 9. Nf5 $5 c6 $6 10. g4 $5 Nf6 $1 11. Rg1 $1 cxb5 $6 12. h4 $5 Qg6 $2 13. h5 $5 Qg5 $2 14. Qf3 $5 Ng8 $6 15. Bxf4 $5 Qf6 $1 16. Nc3 $1 Bc5 $6 17. Nd5 $5 Qxb2 $6 18. Bd6 $3 Bxg1 $2 19. e5 $5 Qxa1+ $2 20. Ke2 $1 Na6 $6 21. Nxg7+ $3 Kd8 $1 22. Qf6+ $5 Nxf6 $6 23. Be7# $3 1-0`,
  },
  {
    divisionCode: 'C2B',
    tournamentKey: 'demo-wijk',
    encounterKey: 'demo-enc-2',
    isFinal: true,
    pgn: `[Event "DEMO — Torneo Wijk aan Zee"]
[Site "Wijk aan Zee (demo)"]
[Date "1999.01.20"]
[Round "4"]
[White "Garry Kasparov"]
[Black "Veselin Topalov"]
[Result "1-0"]
[ECO "B07"]
[Opening "Pirc Defence"]

1. e4 { [%eval 0.3] } 1... d6 { [%eval 0.2] } 2. d4 { [%eval 0.4] } 2... Nf6 { [%eval 0.3] } 3. Nc3 { [%eval 0.3] } 3... g6 { [%eval 0.35] } 4. Be3 { [%eval 0.4] } 4... Bg7 { [%eval 0.4] } 5. Qd2 { [%eval 0.4] } 5... c6 { [%eval 0.5] } 6. f3 { [%eval 0.5] } 6... b5 { [%eval 0.6] } 7. Nge2 { [%eval 0.6] } 7... Nbd7 { [%eval 0.65] } 8. Bh6 { [%eval 0.7] Best move. } 8... Bxh6 { [%eval 0.7] } 9. Qxh6 { [%eval 0.8] } 9... Bb7 { [%eval 0.9] } 10. a3 { [%eval 0.9] } 10... e5 { [%eval 1.0] } 11. O-O-O { [%eval 1.1] } 11... Qe7 { [%eval 1.2] } 12. Kb1 { [%eval 1.2] Best move. } 12... a6 { [%eval 1.3] } 13. Nc1 { [%eval 1.4] Excellent. } 13... O-O-O { [%eval 1.5] } 14. Nb3 { [%eval 1.6] } 14... exd4 { [%eval 1.8] } 15. Rxd4 { [%eval 1.9] } 15... c5 { [%eval 2.1] } 16. Rd1 { [%eval 2.2] } 16... Nb6 { [%eval 2.4] } 17. g3 { [%eval 2.5] } 17... Kb8 { [%eval 2.6] } 18. Na5 { [%eval 2.7] } 18... Ba8 { [%eval 2.9] } 19. Bh3 { [%eval 3.0] } 19... d5 { [%eval 3.2] } 20. Qf4+ { [%eval 3.4] } 20... Ka7 { [%eval 3.6] } 21. Rhe1 { [%eval 3.8] } 21... d4 { [%eval 4.0] } 22. Nd5 { [%eval 4.4] Brilliant! } 22... Nbxd5 { [%eval 5.1] } 23. exd5 { [%eval 5.4] } 23... Qd6 { [%eval 5.6] } 24. Rxd4 { [%eval 5.9] } 24... cxd4 { [%eval 6.5] } 25. Re7+ { [%eval 7.2] Brilliant! } 25... Kb6 { [%eval 8.0] } 26. Qxd4+ { [%eval 9.1] } 26... Kxa5 { [%eval 11.0] } 27. b4+ { [%eval 12.0] Brilliant! } 27... Ka4 { [%eval 14.0] } 28. Qc3 { [%eval 15.0] } 28... Qxd5 { [%eval 16.0] Blunder. } 29. Ra7 { [%eval 18.0] Brilliant! } 29... Bb7 { [%eval 20.0] } 30. Rxb7 { [%eval 22.0] } 30... Qc4 { [%eval 24.0] } 31. Qxf6 { [%eval 26.0] } 31... Kxa3 { [%eval 28.0] } 32. Qxa6+ { [%eval 30.0] } 32... Kxb4 { [%eval 30.0] } 33. c3+ { [%eval 30.0] } 33... Kxc3 { [%eval 30.0] } 34. Qa1+ { [%eval 30.0] } 34... Kd2 { [%eval 30.0] } 35. Qb2+ { [%eval 30.0] } 35... Kd1 { [%eval 30.0] } 36. Bf1 { [%eval 30.0] } 36... Rd2 { [%eval 30.0] } 37. Rd7 { [%eval 30.0] } 37... Rxd7 { [%eval 30.0] } 38. Bxc4 { [%eval 30.0] } 38... bxc4 { [%eval 30.0] } 39. Qxh8 { [%eval 30.0] } 39... Rd3 { [%eval 30.0] } 40. Qa8 { [%eval 30.0] } 40... c3 { [%eval 30.0] } 41. Qa4+ { [%eval 30.0] } 41... Ke1 { [%eval 30.0] } 42. f4 { [%eval 30.0] } 42... f5 { [%eval 30.0] } 43. Kc1 { [%eval 30.0] } 43... Rd2 { [%eval 30.0] } 44. Qa7 { [%eval 30.0] } 1-0`,
  },
  {
    divisionCode: 'C2A',
    tournamentKey: 'demo-siglo',
    encounterKey: 'demo-enc-3',
    isFinal: true,
    pgn: `[Event "DEMO — Torneo del Siglo"]
[Site "Nueva York (demo)"]
[Date "1956.10.17"]
[Round "?"]
[White "Donald Byrne"]
[Black "Robert James Fischer"]
[Result "0-1"]
[ECO "D97"]
[Opening "Grünfeld, Russian"]

{Partida del siglo: una de las mejores de la historia, jugada por Fischer con 13 años.} 1. Nf3 {De libro} Nf6 {De libro} 2. c4 g6 3. Nc3 Bg7 4. d4 O-O 5. Bf4 d5 6. Qb3 dxc4 7. Qxc4 c6 8. e4 Nbd7 9. Rd1 Nb6 10. Qc5 Bg4 11. Bg5 {Mejor} Na4?! {Imprecisión aparente: comienza la combinación} 12. Qa3 Nxc3 13. bxc3 Nxe4?? {Error garrafal aparente…} 14. Bxe7 Qb6 15. Bc4 Nxc3 16. Bc5 Rfe8+ 17. Kf1 Be6!! {Brillante} 18. Bxb6 Bxc4+ 19. Kg1 Ne2+ 20. Kf1 Nxd4+ 21. Kg1 Ne2+ 22. Kf1 Nc3+ 23. Kg1 axb6 24. Qb4 Ra4 25. Qxb6 Nxd1 26. h3 Rxa2 27. Kh2 Nxf2 28. Re1 Rxe1 29. Qd8+ Bf8 30. Nxe1 Bd5 31. Nf3 Ne4 32. Qb8 b5 33. h4 h5 34. Ne5 Kg7 35. Kg1 Bc5+ 36. Kf1 Ng3+ 37. Ke1 Bb4+ 38. Kd1 Bb3+ 39. Kc1 Ne2+ 40. Kb1 Nc3+ 41. Kc1 Rc2# 0-1`,
  },
]

interface DemoTournament {
  key: string
  divisionCode: string
  name: string
  date: string
  location: string
  finalist1: string
  finalist2: string
  result: string
  champion: string
}

const DEMO_TOURNAMENTS: DemoTournament[] = [
  {
    key: 'demo-magistral',
    divisionCode: 'C1A',
    name: 'DEMO — Torneo Magistral',
    date: '1858-10-21',
    location: 'París',
    finalist1: 'Paul Morphy',
    finalist2: 'Duque de Brunswick y Conde Isouard',
    result: '1-0',
    champion: 'Paul Morphy',
  },
  {
    key: 'demo-inmortal',
    divisionCode: 'C1A',
    name: 'DEMO — Torneo Inmortal',
    date: '1851-06-21',
    location: 'Londres',
    finalist1: 'Adolf Anderssen',
    finalist2: 'Lionel Kieseritzky',
    result: '1-0',
    champion: 'Adolf Anderssen',
  },
  {
    key: 'demo-wijk',
    divisionCode: 'C2B',
    name: 'DEMO — Torneo Wijk aan Zee',
    date: '1999-01-20',
    location: 'Wijk aan Zee',
    finalist1: 'Garry Kasparov',
    finalist2: 'Veselin Topalov',
    result: '1-0',
    champion: 'Garry Kasparov',
  },
  {
    key: 'demo-siglo',
    divisionCode: 'C2A',
    name: 'DEMO — Torneo del Siglo',
    date: '1956-10-17',
    location: 'Nueva York',
    finalist1: 'Donald Byrne',
    finalist2: 'Robert James Fischer',
    result: '0-1',
    champion: 'Robert James Fischer',
  },
]

const DEMO_ENCOUNTERS = [
  { key: 'demo-enc-1', a: 'C1A', b: 'C1B', date: '1851-06-21', playerA: 'Adolf Anderssen', playerB: 'Lionel Kieseritzky', playerAColor: 'white', result: 'A', notes: 'Dato de demostración: partida Inmortal (1851).' },
  { key: 'demo-enc-2', a: 'C1A', b: 'C1B', date: '1999-01-20', playerA: 'Garry Kasparov', playerB: 'Veselin Topalov', playerAColor: 'white', result: 'A', notes: 'Dato de demostración: Kasparov–Topalov (1999).' },
  { key: 'demo-enc-3', a: 'C2A', b: 'C2B', date: '1956-10-17', playerA: 'Donald Byrne', playerB: 'Robert James Fischer', playerAColor: 'white', result: 'B', notes: 'Dato de demostración: la partida del siglo (1956), victoria de la división B.' },
]

async function main() {
  const withDemo = process.argv.includes('--demo') || process.argv.includes('seed:demo')

  // 1. Divisiones (idempotente)
  for (const d of DIVISIONS) {
    await prisma.division.upsert({
      where: { code: d.code },
      update: { name: d.name, shortName: d.shortName, categoryNumber: d.categoryNumber, divisionLetter: d.divisionLetter, sortOrder: d.sortOrder },
      create: d,
    })
  }
  console.log(`✓ Divisiones: ${DIVISIONS.length} aseguradas`)

  // 2. Usuario administrador. No hay valores por defecto: si hay que crearlo,
  //    las credenciales deben venir del entorno y la contraseña pasar la
  //    validación de fortaleza (ver .env.example y README).
  const existingAdmin = await prisma.adminUser.findFirst()
  if (!existingAdmin) {
    const username = (process.env.ADMIN_USERNAME || '').trim()
    const password = process.env.ADMIN_PASSWORD || ''
    if (!username) {
      throw new Error('Falta ADMIN_USERNAME en el entorno (no se admiten valores por defecto).')
    }
    const strength = validatePasswordStrength(password)
    if (!strength.ok) {
      throw new Error(`ADMIN_PASSWORD: ${strength.error}`)
    }
    await prisma.adminUser.create({ data: { username, passwordHash: hashPassword(password) } })
    console.log(`✓ Administrador creado: "${username}" (cambia la contraseña desde el panel)`)
  } else {
    console.log('✓ Administrador ya existe (no se modifica)')
  }

  // 3. Datos de demostración
  if (withDemo) {
    const divByCode = new Map((await prisma.division.findMany()).map((d) => [d.code, d]))

    // Torneos demo
    const tournamentIds = new Map<string, number>()
    for (const t of DEMO_TOURNAMENTS) {
      const division = divByCode.get(t.divisionCode)
      if (!division) continue
      const existing = await prisma.tournament.findFirst({ where: { name: t.name, isDemo: true } })
      if (existing) {
        tournamentIds.set(t.key, existing.id)
        continue
      }
      const created = await prisma.tournament.create({
        data: {
          divisionId: division.id,
          name: t.name,
          date: t.date,
          sortDate: sortKeyFromDate(t.date),
          location: t.location,
          finalist1: t.finalist1,
          finalist2: t.finalist2,
          result: t.result,
          champion: t.champion,
          notes: 'Torneo de demostración con partidas históricas de dominio público. Puede eliminarse desde el panel.',
          isDemo: true,
        },
      })
      tournamentIds.set(t.key, created.id)
    }
    console.log(`✓ Torneos demo: ${tournamentIds.size}`)

    // Partidas demo
    const gameIds = new Map<string, number>()
    for (const g of DEMO_GAMES) {
      const hash = pgnHash(g.pgn)
      const existing = await prisma.game.findUnique({ where: { pgnHash: hash } })
      if (existing) {
        gameIds.set(g.tournamentKey, existing.id)
        continue
      }
      const parsed = parsePgn(g.pgn)
      if (parsed.length === 0 || parsed[0].moves.length === 0) {
        console.error(`✗ PGN demo inválido (${g.tournamentKey}):`, parsed[0]?.errors ?? 'sin movimientos')
        continue
      }
      if (parsed[0].errors.length > 0) {
        console.error(`✗ PGN demo con errores (${g.tournamentKey}):`, parsed[0].errors)
        continue
      }
      const division = divByCode.get(g.divisionCode)
      const result = await storeGame({
        parsed: parsed[0],
        rawPgn: g.pgn,
        divisionId: division?.id ?? null,
        tournamentId: tournamentIds.get(g.tournamentKey) ?? null,
        isDemo: true,
      })
      if (result.ok && result.gameId) {
        gameIds.set(g.tournamentKey, result.gameId)
        if (g.isFinal) {
          const tid = tournamentIds.get(g.tournamentKey)
          if (tid) await prisma.tournament.update({ where: { id: tid }, data: { finalGameId: result.gameId } })
        }
      } else {
        console.warn(`⚠ Partida demo omitida (${g.tournamentKey}): ${result.error}`)
      }
    }
    console.log(`✓ Partidas demo: ${gameIds.size}`)

    // Enfrentamientos demo
    for (const e of DEMO_ENCOUNTERS) {
      const existing = await prisma.encounter.findFirst({ where: { playerA: e.playerA, playerB: e.playerB, isDemo: true } })
      if (existing) continue
      const a = divByCode.get(e.a)
      const b = divByCode.get(e.b)
      if (!a || !b) continue
      const gameKey = DEMO_GAMES.find((g) => g.encounterKey === e.key)?.tournamentKey
      const gameId = gameKey ? (gameIds.get(gameKey) ?? null) : null
      await prisma.encounter.create({
        data: {
          divisionAId: a.id,
          divisionBId: b.id,
          date: e.date,
          sortDate: sortKeyFromDate(e.date),
          playerA: e.playerA,
          playerB: e.playerB,
          playerAColor: e.playerAColor,
          result: e.result,
          gameId,
          notes: e.notes,
          isDemo: true,
        },
      })
    }
    console.log('✓ Enfrentamientos demo registrados')
  }

  console.log('\nSemilla completada.')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
