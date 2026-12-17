// Consultas de datos compartidas por las páginas públicas (server components).

import { prisma } from './prisma'
import { divisionShort, matchupLabel } from './format'

/** Pareo de divisiones permitido en enfrentamientos (especificación 4.2). */
export const MATCHUP_PAIRINGS: [string, string][] = [
  ['C1A', 'C1B'],
  ['C2A', 'C2B'],
  ['C3A', 'C3B'],
  ['C4A', 'C4B'],
]

export async function getDivisions() {
  return prisma.division.findMany({ orderBy: { sortOrder: 'asc' } })
}

export async function getDivisionByCode(code: string) {
  return prisma.division.findUnique({ where: { code } })
}

export interface MatchupCounters {
  winsA: number
  winsB: number
  draws: number
  total: number
}

/** Contadores históricos calculados desde los RESULTADOS registrados. */
export async function getMatchupCounters(divisionAId: number, divisionBId: number): Promise<MatchupCounters> {
  const encounters = await prisma.encounter.findMany({
    where: { divisionAId, divisionBId },
    select: { result: true },
  })
  let winsA = 0
  let winsB = 0
  let draws = 0
  for (const e of encounters) {
    if (e.result === 'A') winsA++
    else if (e.result === 'B') winsB++
    else if (e.result === 'DRAW') draws++
  }
  return { winsA, winsB, draws, total: encounters.length }
}

/** Los cuatro pareos con sus divisiones y contadores. */
export async function getMatchupsOverview() {
  const divisions = await getDivisions()
  const byCode = new Map(divisions.map((d) => [d.code, d]))
  const result = []
  for (const [codeA, codeB] of MATCHUP_PAIRINGS) {
    const a = byCode.get(codeA)
    const b = byCode.get(codeB)
    if (!a || !b) continue
    const counters = await getMatchupCounters(a.id, b.id)
    result.push({
      slug: `${codeA}-${codeB}`.toLowerCase(),
      label: matchupLabel(divisionShort(codeA), divisionShort(codeB)),
      divisionA: a,
      divisionB: b,
      counters,
    })
  }
  return result
}

export async function getMatchupBySlug(slug: string) {
  for (const [codeA, codeB] of MATCHUP_PAIRINGS) {
    if (`${codeA}-${codeB}`.toLowerCase() === slug) {
      return { codeA, codeB }
    }
  }
  return null
}

/** Estadísticas para la portada (números reales de la base de datos). */
export async function getHomeStats() {
  const [games, tournaments, brilliants, encounters, divisions] = await Promise.all([
    prisma.game.count(),
    prisma.tournament.count(),
    prisma.notableMove.count({ where: { classification: 'brilliant' } }),
    prisma.encounter.count(),
    prisma.division.count(),
  ])
  return { games, tournaments, brilliants, encounters, divisions }
}

/** Partidas recientes con contexto (torneo/división). */
export async function getRecentGames(limit = 8) {
  return prisma.game.findMany({
    orderBy: [{ createdAt: 'desc' }],
    take: limit,
    include: {
      division: true,
      tournament: { select: { id: true, name: true } },
    },
  })
}

/** Detalle de partida con movimientos parseados. */
export async function getGameForViewer(id: number) {
  const game = await prisma.game.findUnique({
    where: { id },
    include: {
      division: true,
      tournament: { select: { id: true, name: true } },
      encounter: { include: { divisionA: true, divisionB: true } },
    },
  })
  if (!game) return null
  const data = JSON.parse(game.moves) as {
    moves: import('./pgn/parser').ParsedMove[]
    initialFen?: string | null
    result?: string
    warnings?: string[]
    errors?: string[]
  }
  return { game, parsed: data }
}

/** Agregado de aperturas por ECO + nombre. */
export async function getOpenings() {
  const games = await prisma.game.findMany({
    where: { OR: [{ eco: { not: null } }, { openingName: { not: null } }] },
    select: {
      id: true,
      eco: true,
      openingName: true,
      white: true,
      black: true,
      result: true,
      date: true,
      division: { select: { name: true } },
    },
    orderBy: { sortDate: 'desc' },
  })
  const map = new Map<
    string,
    {
      eco: string | null
      name: string
      count: number
      whiteWins: number
      blackWins: number
      draws: number
      players: Set<string>
      gameIds: number[]
      lastDate?: string | null
    }
  >()
  for (const g of games) {
    const key = `${g.eco ?? ''}|${g.openingName ?? ''}`
    let entry = map.get(key)
    if (!entry) {
      entry = {
        eco: g.eco,
        name: g.openingName ?? 'Apertura sin nombre',
        count: 0,
        whiteWins: 0,
        blackWins: 0,
        draws: 0,
        players: new Set(),
        gameIds: [],
        lastDate: null,
      }
      map.set(key, entry)
    }
    entry.count++
    if (g.result === '1-0') entry.whiteWins++
    else if (g.result === '0-1') entry.blackWins++
    else if (g.result === '1/2-1/2') entry.draws++
    entry.players.add(g.white)
    entry.players.add(g.black)
    entry.gameIds.push(g.id)
    if (!entry.lastDate || (g.date ?? '') > entry.lastDate) entry.lastDate = g.date
  }
  // Partidas sin apertura identificada
  const unknown = await prisma.game.count({
    where: { AND: [{ eco: null }, { openingName: null }] },
  })
  return {
    openings: [...map.values()].sort((a, b) => b.count - a.count),
    unknownCount: unknown,
  }
}

/** Lista de partidas con filtros opcionales (división, torneo, ECO). */
export async function getGamesList(filter?: { divisionCode?: string; tournamentId?: number; eco?: string }) {
  const where: Record<string, unknown> = {}
  if (filter?.divisionCode) where.division = { code: filter.divisionCode }
  if (filter?.tournamentId) where.tournamentId = filter.tournamentId
  if (filter?.eco) where.eco = filter.eco
  return prisma.game.findMany({
    where,
    orderBy: [{ sortDate: 'desc' }, { id: 'desc' }],
    include: {
      division: { select: { name: true, code: true, shortName: true } },
      tournament: { select: { id: true, name: true } },
    },
  })
}
