// ---------------------------------------------------------------------------
// Consultas de datos compartidas por las páginas (componentes cliente) a
// través de supabase-js con la clave anon: TODO pasa por RLS en el servidor.
//
// Puerto de las antiguas consultas de servidor (src/lib/queries.ts). Los
// volúmenes de un archivo de comunidad son pequeños, así que los «joins»
// (división/torneo/enfrentamiento) se resuelven en el cliente con consultas
// simples y predecibles en lugar de embeds encadenados.
// ---------------------------------------------------------------------------

import { getSupabase, isSupabaseConfigured } from "./supabase";
import { divisionShort, matchupLabel } from "./format";
import type { ParsedMove } from "./pgn/parser";

/** Divisiones (tabla Division, columnas camelCase de Prisma). */
export interface DivisionRow {
  id: number;
  code: string;
  categoryNumber: number;
  divisionLetter: string;
  name: string;
  shortName: string;
  description: string | null;
  sortOrder: number;
}

export interface TournamentRow {
  id: number;
  divisionId: number;
  name: string;
  date: string | null;
  sortDate: string | null;
  location: string | null;
  finalist1: string | null;
  finalist2: string | null;
  result: string | null;
  champion: string | null;
  notes: string | null;
  finalGameId: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface EncounterRow {
  id: number;
  divisionAId: number;
  divisionBId: number;
  date: string | null;
  sortDate: string | null;
  playerA: string;
  playerB: string;
  playerAColor: string;
  result: string | null;
  gameId: number | null;
  notes: string | null;
  isQualification: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface GameRow {
  id: number;
  white: string;
  black: string;
  whiteElo: string | null;
  blackElo: string | null;
  event: string | null;
  site: string | null;
  date: string | null;
  sortDate: string | null;
  round: string | null;
  result: string;
  eco: string | null;
  openingName: string | null;
  pgnOriginal: string;
  pgnHash: string;
  moves: string;
  headers: string;
  plyCount: number;
  hasEvals: boolean;
  analysisStatus: string;
  analysisEngine: string | null;
  analysisDepth: number | null;
  analyzedAt: string | null;
  analysisError: string | null;
  accuracyWhite: number | null;
  accuracyBlack: number | null;
  analysisStats: string | null;
  divisionId: number | null;
  tournamentId: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface NotableMoveRowPublic {
  id: number;
  gameId: number;
  ply: number;
  moveNumber: number;
  color: string;
  san: string;
  classification: string;
  comment: string | null;
  evalText: string | null;
  fenBefore: string;
  fenAfter: string;
}

/** Pareo de divisiones permitido en enfrentamientos (especificación 4.2). */
export const MATCHUP_PAIRINGS: [string, string][] = [
  ["C1A", "C1B"],
  ["C2A", "C2B"],
  ["C3A", "C3B"],
  ["C4A", "C4B"],
];

const GAME_LIST_FIELDS =
  "id,white,black,whiteElo,blackElo,date,sortDate,result,eco,openingName,divisionId,tournamentId,analysisStatus,analysisEngine,analysisDepth,plyCount,createdAt";

export async function getDivisions(): Promise<DivisionRow[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await getSupabase()
    .from("Division")
    .select("*")
    .order("sortOrder", { ascending: true });
  if (error) throw error;
  return (data ?? []) as DivisionRow[];
}

export async function getDivisionByCode(code: string): Promise<DivisionRow | null> {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await getSupabase()
    .from("Division")
    .select("*")
    .eq("code", code.toUpperCase())
    .maybeSingle();
  if (error) throw error;
  return (data as DivisionRow) ?? null;
}

export interface MatchupCounters {
  winsA: number;
  winsB: number;
  draws: number;
  total: number;
}

/** Contadores históricos calculados desde los RESULTADOS registrados. */
export async function getMatchupCounters(divisionAId: number, divisionBId: number): Promise<MatchupCounters> {
  if (!isSupabaseConfigured) return { winsA: 0, winsB: 0, draws: 0, total: 0 };
  const { data, error } = await getSupabase()
    .from("Encounter")
    .select("result")
    .eq("divisionAId", divisionAId)
    .eq("divisionBId", divisionBId);
  if (error) throw error;
  let winsA = 0, winsB = 0, draws = 0;
  for (const e of (data ?? []) as { result: string | null }[]) {
    if (e.result === "A") winsA++;
    else if (e.result === "B") winsB++;
    else if (e.result === "DRAW") draws++;
  }
  return { winsA, winsB, draws, total: (data ?? []).length };
}

export interface MatchupOverview {
  slug: string;
  label: string;
  divisionA: DivisionRow;
  divisionB: DivisionRow;
  counters: MatchupCounters;
}

/** Los cuatro pareos con sus divisiones y contadores. */
export async function getMatchupsOverview(): Promise<MatchupOverview[]> {
  const divisions = await getDivisions();
  const byCode = new Map(divisions.map((d) => [d.code, d]));
  const result: MatchupOverview[] = [];
  for (const [codeA, codeB] of MATCHUP_PAIRINGS) {
    const a = byCode.get(codeA);
    const b = byCode.get(codeB);
    if (!a || !b) continue;
    const counters = await getMatchupCounters(a.id, b.id);
    result.push({
      slug: `${codeA}-${codeB}`.toLowerCase(),
      label: matchupLabel(divisionShort(codeA), divisionShort(codeB)),
      divisionA: a,
      divisionB: b,
      counters,
    });
  }
  return result;
}

export async function getMatchupBySlug(slug: string): Promise<{ codeA: string; codeB: string } | null> {
  for (const [codeA, codeB] of MATCHUP_PAIRINGS) {
    if (`${codeA}-${codeB}`.toLowerCase() === slug) return { codeA, codeB };
  }
  return null;
}

/** Estadísticas para la portada (números reales de la base de datos). */
export async function getHomeStats() {
  const zero = { games: 0, tournaments: 0, brilliants: 0, encounters: 0, divisions: 0 };
  if (!isSupabaseConfigured) return zero;
  const sb = getSupabase();
  const [games, tournaments, brilliants, encounters, divisions] = await Promise.all([
    sb.from("Game").select("id", { count: "exact", head: true }).eq("isGranTournament", false).eq("isTeamChampionship", false),
    sb.from("Tournament").select("id", { count: "exact", head: true }),
    sb.from("NotableMove").select("id", { count: "exact", head: true }).eq("classification", "brilliant"),
    sb.from("Encounter").select("id", { count: "exact", head: true }),
    sb.from("Division").select("id", { count: "exact", head: true }),
  ]);
  return {
    games: games.count ?? 0,
    tournaments: tournaments.count ?? 0,
    brilliants: brilliants.count ?? 0,
    encounters: encounters.count ?? 0,
    divisions: divisions.count ?? 0,
  };
}

/** Partidas recientes (solo campos de lista; el detalle se carga aparte). */
export async function getRecentGames(limit = 8): Promise<GameRow[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await getSupabase()
    .from("Game")
    .select(GAME_LIST_FIELDS)
    .eq("isGranTournament", false)
    .eq("isTeamChampionship", false)
    .order("createdAt", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []) as GameRow[];
}

/** Torneos (versión ligera para etiquetas y selectores). */
export interface TournamentLight {
  id: number;
  name: string;
  divisionId: number;
}

export async function getTournamentsLight(): Promise<TournamentLight[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await getSupabase()
    .from("Tournament")
    .select("id,name,divisionId")
    .order("name", { ascending: true });
  if (error) throw error;
  return (data ?? []) as TournamentLight[];
}

/** Detalle de partida con movimientos parseados y su contexto. */
export async function getGameForViewer(id: number): Promise<{
  game: GameRow;
  parsed: { moves: ParsedMove[]; initialFen?: string | null; result?: string; warnings?: string[]; errors?: string[] };
  division: DivisionRow | null;
  tournament: { id: number; name: string } | null;
  encounter: (EncounterRow & { divisionA: DivisionRow; divisionB: DivisionRow }) | null;
} | null> {
  if (!isSupabaseConfigured) return null;
  const sb = getSupabase();
  const { data: game, error } = await sb.from("Game").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  if (!game) return null;
  const g = game as GameRow;

  const parsed = (() => {
    try {
      const value: unknown = JSON.parse(g.moves);
      if (value && typeof value === "object" && Array.isArray((value as { moves?: unknown }).moves)) {
        return value as {
          moves: ParsedMove[];
          initialFen?: string | null;
          result?: string;
          warnings?: string[];
          errors?: string[];
        };
      }
      return { moves: [] as ParsedMove[], errors: ["El registro de jugadas tiene un formato no válido."] };
    } catch {
      return { moves: [] as ParsedMove[], errors: ["No se pudo interpretar el registro de jugadas."] };
    }
  })();

  // Contexto en paralelo (los «joins» se resuelven en el cliente)
  const divisionQ = g.divisionId
    ? sb.from("Division").select("*").eq("id", g.divisionId).maybeSingle()
    : null;
  const tournamentQ = g.tournamentId
    ? sb.from("Tournament").select("id,name").eq("id", g.tournamentId).maybeSingle()
    : null;
  const encounterQ = sb.from("Encounter").select("*").eq("gameId", id).maybeSingle();
  const [division, tournament, encounter] = await Promise.all([divisionQ, tournamentQ, encounterQ]);
  if (division?.error) throw division.error;
  if (tournament?.error) throw tournament.error;
  if (encounter.error) throw encounter.error;

  let enc: (EncounterRow & { divisionA: DivisionRow; divisionB: DivisionRow }) | null = null;
  if (encounter.data) {
    const e = encounter.data as EncounterRow;
    const [da, db] = await Promise.all([
      sb.from("Division").select("*").eq("id", e.divisionAId).maybeSingle(),
      sb.from("Division").select("*").eq("id", e.divisionBId).maybeSingle(),
    ]);
    if (da.error) throw da.error;
    if (db.error) throw db.error;
    enc = { ...e, divisionA: da.data as DivisionRow, divisionB: db.data as DivisionRow };
  }

  return {
    game: g,
    parsed,
    division: (division?.data as DivisionRow) ?? null,
    tournament: (tournament?.data as { id: number; name: string }) ?? null,
    encounter: enc,
  };
}

/** Torneo con su división, final y partidas. */
export async function getTournamentForPage(
  id: number
): Promise<{ tournament: TournamentRow; division: DivisionRow; finalGame: { id: number; white: string; black: string } | null; games: GameRow[] } | null> {
  if (!isSupabaseConfigured) return null;
  const sb = getSupabase();
  const { data: t, error } = await sb.from("Tournament").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  if (!t) return null;
  const tournament = t as TournamentRow;

  const [division, finalGame, games] = await Promise.all([
    sb.from("Division").select("*").eq("id", tournament.divisionId).maybeSingle(),
    tournament.finalGameId
      ? sb.from("Game").select("id,white,black").eq("id", tournament.finalGameId).maybeSingle()
      : null,
    sb.from("Game")
      .select(GAME_LIST_FIELDS)
      .eq("tournamentId", id)
      .order("sortDate", { ascending: false, nullsFirst: false })
      .order("id", { ascending: false }),
  ]);
  if (division.error) throw division.error;
  if (finalGame?.error) throw finalGame.error;
  if (games.error) throw games.error;

  return {
    tournament,
    division: division.data as DivisionRow,
    finalGame: (finalGame?.data as { id: number; white: string; black: string }) ?? null,
    games: (games.data ?? []) as GameRow[],
  };
}

/** División con sus torneos y número de partidas. */
export async function getDivisionForPage(
  code: string
): Promise<{ division: DivisionRow; tournaments: TournamentRow[]; gameCount: number } | null> {
  if (!isSupabaseConfigured) return null;
  const sb = getSupabase();
  const division = await getDivisionByCode(code);
  if (!division) return null;
  const [tournaments, count] = await Promise.all([
    sb.from("Tournament")
      .select("*")
      .eq("divisionId", division.id)
      .order("sortDate", { ascending: false, nullsFirst: false })
      .order("id", { ascending: false }),
    sb.from("Game").select("id", { count: "exact", head: true }).eq("divisionId", division.id),
  ]);
  if (tournaments.error) throw tournaments.error;
  return {
    division,
    tournaments: (tournaments.data ?? []) as TournamentRow[],
    gameCount: count.count ?? 0,
  };
}

/** Enfrentamientos de un pareo (ordenados por fecha). */
export async function getEncountersForMatchup(
  divisionAId: number,
  divisionBId: number
): Promise<EncounterRow[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await getSupabase()
    .from("Encounter")
    .select("*")
    .eq("divisionAId", divisionAId)
    .eq("divisionBId", divisionBId)
    .order("sortDate", { ascending: false, nullsFirst: false })
    .order("id", { ascending: false });
  if (error) throw error;
  return (data ?? []) as EncounterRow[];
}

/** Lista de partidas con filtros opcionales (división, torneo, ECO). */
export async function getGamesList(filter?: {
  divisionCode?: string;
  tournamentId?: number;
  eco?: string;
}): Promise<GameRow[]> {
  if (!isSupabaseConfigured) return [];
  let q = getSupabase()
    .from("Game")
    .select(GAME_LIST_FIELDS)
    .eq("isGranTournament", false)
    .eq("isTeamChampionship", false)
    .order("sortDate", { ascending: false, nullsFirst: false })
    .order("id", { ascending: false });
  if (filter?.divisionCode) {
    const d = await getDivisionByCode(filter.divisionCode);
    if (!d) return [];
    q = q.eq("divisionId", d.id);
  }
  if (filter?.tournamentId) q = q.eq("tournamentId", filter.tournamentId);
  if (filter?.eco) q = q.eq("eco", filter.eco);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as GameRow[];
}

/** Agregado de aperturas por ECO + nombre (computado en el cliente). */
export async function getOpenings() {
  if (!isSupabaseConfigured) return { openings: [], unknownCount: 0 };
  const { data, error } = await getSupabase()
    .from("Game")
    .select("id,eco,openingName,white,black,result,date,divisionId")
    .eq("isGranTournament", false)
    .or("eco.neq.null,openingName.neq.null")
    .order("sortDate", { ascending: false, nullsFirst: false });
  if (error) throw error;
  const games = (data ?? []) as {
    id: number; eco: string | null; openingName: string | null;
    white: string; black: string; result: string; date: string | null; divisionId: number | null;
  }[];

  const map = new Map<
    string,
    {
      eco: string | null;
      name: string;
      count: number;
      whiteWins: number;
      blackWins: number;
      draws: number;
      players: Set<string>;
      gameIds: number[];
      lastDate?: string | null;
    }
  >();
  for (const g of games) {
    const key = `${g.eco ?? ""}|${g.openingName ?? ""}`;
    let entry = map.get(key);
    if (!entry) {
      entry = {
        eco: g.eco,
        name: g.openingName ?? "Apertura sin nombre",
        count: 0,
        whiteWins: 0,
        blackWins: 0,
        draws: 0,
        players: new Set(),
        gameIds: [],
        lastDate: null,
      };
      map.set(key, entry);
    }
    entry.count++;
    if (g.result === "1-0") entry.whiteWins++;
    else if (g.result === "0-1") entry.blackWins++;
    else if (g.result === "1/2-1/2") entry.draws++;
    entry.players.add(g.white);
    entry.players.add(g.black);
    entry.gameIds.push(g.id);
    if (!entry.lastDate || (g.date ?? "") > entry.lastDate) entry.lastDate = g.date;
  }

  const { count: unknown } = await getSupabase()
    .from("Game")
    .select("id", { count: "exact", head: true })
    .is("eco", null)
    .is("openingName", null);

  return {
    openings: [...map.values()].sort((a, b) => b.count - a.count),
    unknownCount: unknown ?? 0,
  };
}

/** Jugadas destacadas con el contexto de su partida (jugadas/brillantes/errores). */
export async function getNotableMovesWithGames(
  classifications: string[],
  limit = 100
): Promise<
  { move: NotableMoveRowPublic; game: GameRow; from: string; to: string }[]
> {
  if (!isSupabaseConfigured) return [];
  const sb = getSupabase();
  const [nmRes, gamesRes] = await Promise.all([
    sb.from("NotableMove").select("*").in("classification", classifications).limit(limit * 2),
    sb.from("Game").select(`${GAME_LIST_FIELDS},moves`).eq("isGranTournament", false),
  ]);
  if (nmRes.error) throw nmRes.error;
  if (gamesRes.error) throw gamesRes.error;

  const gameById = new Map<string, GameRow>();
  for (const g of (gamesRes.data ?? []) as GameRow[]) gameById.set(String(g.id), g);

  const out: { move: NotableMoveRowPublic; game: GameRow; from: string; to: string }[] = [];
  for (const nm of (nmRes.data ?? []) as NotableMoveRowPublic[]) {
    const game = gameById.get(String(nm.gameId));
    if (!game) continue;
    let moves: ParsedMove[] = [];
    try {
      moves = (JSON.parse(game.moves) as { moves: ParsedMove[] }).moves ?? [];
    } catch {
      continue;
    }
    const mv = moves.find((m) => m.ply === nm.ply);
    if (!mv) continue;
    const { moves: _m, ...gameLite } = game;
    out.push({ move: nm, game: gameLite as GameRow, from: mv.from, to: mv.to });
  }
  out.sort((a, b) => {
    const da = a.game.sortDate ?? "";
    const db = b.game.sortDate ?? "";
    if (da !== db) return da < db ? 1 : -1;
    if (a.game.id !== b.game.id) return b.game.id - a.game.id;
    return a.move.ply - b.move.ply;
  });
  return out.slice(0, limit);
}

/** Conteos por clasificación (para los filtros de la página de errores). */
export async function getNotableMoveCounts(keys: string[]): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  if (!isSupabaseConfigured) return out;
  await Promise.all(
    keys.map(async (k) => {
      const { count } = await getSupabase()
        .from("NotableMove")
        .select("id", { count: "exact", head: true })
        .eq("classification", k);
      out[k] = count ?? 0;
    })
  );
  return out;
}

// ---------------------------------------------------------------------------
// Re-exportaciones de db-extensions.ts: las vistas públicas importan todas las
// funciones de datos desde este módulo (barrel), incluidas las que viven en la
// extensión (contexto resuelto en cliente). El ciclo db → db-extensions → db es
// seguro: las funciones solo se usan en tiempo de ejecución, nunca al enlazar.
// ---------------------------------------------------------------------------
export {
  getGamesListWithContext,
  getRecentChampions,
  getRecentSilverChampions,
  getCategoriesOverview,
  getMatchupDetail,
  getNotableMovesWithCards,
} from "./db-extensions";
