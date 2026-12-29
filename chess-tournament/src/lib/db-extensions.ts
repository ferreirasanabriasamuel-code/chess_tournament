// ---------------------------------------------------------------------------
// Extensiones de la capa de datos cliente: funciones que usan las vistas
// públicas (getGamesListWithContext, getRecentChampions, getCategoriesOverview,
// getMatchupDetail, getNotableMovesWithCards) y el panel de administración.
// Se importan junto con db.ts: los tipos base viven allí.
// ---------------------------------------------------------------------------

import { getSupabase, isSupabaseConfigured } from "./supabase";
import type { DivisionRow, EncounterRow, GameRow, NotableMoveRowPublic, MatchupCounters } from "./db";
import { getDivisions, getDivisionByCode, getTournamentsLight, getGamesList, getMatchupCounters, getEncountersForMatchup } from "./db";
import type { ParsedMove } from "./pgn/parser";

const GAME_LIST_FIELDS =
  "id,white,black,whiteElo,blackElo,date,sortDate,result,eco,openingName,divisionId,tournamentId,analysisStatus,analysisEngine,analysisDepth,plyCount,createdAt";

// ---------------------------------------------------------------------------
// Contexto resuelto en el cliente
// ---------------------------------------------------------------------------

export interface GameListRow extends GameRow {
  division: { code: string; shortName: string; name: string } | null;
  tournament: { id: number; name: string } | null;
}

export async function getGamesListWithContext(filter?: {
  divisionCode?: string; tournamentId?: number; eco?: string;
}): Promise<GameListRow[]> {
  const games = await getGamesList(filter);
  if (games.length === 0) return [];
  const [divisions, tournaments] = await Promise.all([getDivisions(), getTournamentsLight()]);
  const divById = new Map(divisions.map((d) => [d.id, d]));
  const tourById = new Map(tournaments.map((t) => [t.id, t]));
  return games.map((g) => {
    const d = g.divisionId != null ? divById.get(g.divisionId) : undefined;
    const t = g.tournamentId != null ? tourById.get(g.tournamentId) : undefined;
    return { ...g, division: d ? { code: d.code, shortName: d.shortName, name: d.name } : null, tournament: t ? { id: t.id, name: t.name } : null };
  });
}

export async function getRecentChampions(limit = 5): Promise<
  { id: number; name: string; champion: string; division: { shortName: string; name: string } | null }[]
> {
  if (!isSupabaseConfigured) return [];
  const sb = getSupabase();
  const { data, error } = await sb.from("Tournament").select("id,name,champion,sortDate,divisionId")
    .not("champion", "is", null).order("sortDate", { ascending: false, nullsFirst: false }).order("id", { ascending: false }).limit(limit);
  if (error) throw error;
  const rows = (data ?? []) as { id: number; name: string; champion: string; sortDate: string | null; divisionId: number | null }[];
  if (rows.length === 0) return [];
  const divisions = await getDivisions();
  const divById = new Map(divisions.map((d) => [d.id, d]));
  return rows.map((t) => {
    const d = t.divisionId != null ? divById.get(t.divisionId) : undefined;
    return { id: t.id, name: t.name, champion: t.champion, division: d ? { shortName: d.shortName, name: d.name } : null };
  });
}

/** Ganadores de los cuatro duelos decisivos que clasifican al Gran Torneo. */
export async function getRecentSilverChampions(limit = 4): Promise<
  { id: number; champion: string; matchup: string; divisionA: string; divisionB: string; date: string | null }[]
> {
  if (!isSupabaseConfigured) return [];
  const sb = getSupabase();
  const { data, error } = await sb.from("Encounter")
    .select("id,divisionAId,divisionBId,playerA,playerB,gameId,date,sortDate")
    .eq("isQualification", true)
    .not("gameId", "is", null)
    .order("sortDate", { ascending: false, nullsFirst: false })
    .order("id", { ascending: false })
    .limit(limit);
  if (error) throw error;
  const encounters = (data ?? []) as {
    id: number; divisionAId: number; divisionBId: number; playerA: string; playerB: string;
    gameId: number | null; date: string | null; sortDate: string | null;
  }[];
  if (encounters.length === 0) return [];
  const gameIds = encounters.map((e) => e.gameId).filter((id): id is number => id != null);
  const [divisions, gamesRes] = await Promise.all([
    getDivisions(),
    sb.from("Game").select("id,white,black,result").in("id", gameIds),
  ]);
  if (gamesRes.error) throw gamesRes.error;
  const divisionById = new Map(divisions.map((d) => [d.id, d]));
  const gameById = new Map(((gamesRes.data ?? []) as { id: number; white: string; black: string; result: string }[]).map((g) => [g.id, g]));
  return encounters.flatMap((e) => {
    const game = e.gameId == null ? undefined : gameById.get(e.gameId);
    const a = divisionById.get(e.divisionAId);
    const b = divisionById.get(e.divisionBId);
    if (!game || !a || !b) return [];
    const champion = game.result === "1-0" ? game.white : game.result === "0-1" ? game.black : null;
    if (!champion) return [];
    return [{ id: e.id, champion, matchup: `${a.shortName} vs ${b.shortName}`, divisionA: a.shortName, divisionB: b.shortName, date: e.date }];
  });
}

export async function getCategoriesOverview(): Promise<
  { division: DivisionRow; tournamentCount: number; gameCount: number; lastChampion: { tournamentName: string; champion: string } | null }[]
> {
  if (!isSupabaseConfigured) return [];
  const sb = getSupabase();
  const divisions = await getDivisions();
  if (divisions.length === 0) return [];
  const [tournamentRows, gameCounts, tournamentCountRes] = await Promise.all([
    sb.from("Tournament").select("id,divisionId,name,champion,sortDate").order("sortDate", { ascending: false, nullsFirst: false }),
    Promise.all(divisions.map((d) => sb.from("Game").select("id", { count: "exact", head: true }).eq("divisionId", d.id).then((r) => r.count ?? 0))),
    Promise.all(divisions.map((d) => sb.from("Tournament").select("id", { count: "exact", head: true }).eq("divisionId", d.id).then((r) => r.count ?? 0))),
  ]);
  if (tournamentRows.error) throw tournamentRows.error;
  const tours = (tournamentRows.data ?? []) as { id: number; divisionId: number; name: string; champion: string | null; sortDate: string | null }[];
  return divisions.map((division, i) => {
    const mine = tours.filter((t) => t.divisionId === division.id);
    const withChampion = mine.find((t) => t.champion);
    return { division, tournamentCount: tournamentCountRes[i] ?? 0, gameCount: gameCounts[i] ?? 0,
      lastChampion: withChampion ? { tournamentName: withChampion.name, champion: withChampion.champion as string } : null };
  });
}

export async function getMatchupDetail(codeA: string, codeB: string): Promise<{
  divisionA: DivisionRow; divisionB: DivisionRow; counters: MatchupCounters;
  encounters: (EncounterRow & { game: { id: number; white: string; black: string; result: string } | null })[];
} | null> {
  if (!isSupabaseConfigured) return null;
  const [a, b] = await Promise.all([getDivisionByCode(codeA.toUpperCase()), getDivisionByCode(codeB.toUpperCase())]);
  if (!a || !b) return null;
  const [counters, encounters] = await Promise.all([getMatchupCounters(a.id, b.id), getEncountersForMatchup(a.id, b.id)]);
  const withGame = await Promise.all(encounters.map(async (e) => {
    if (e.gameId == null) return { ...e, game: null };
    const { data, error } = await getSupabase().from("Game").select("id,white,black,result").eq("id", e.gameId).maybeSingle();
    if (error) throw error;
    return { ...e, game: (data as { id: number; white: string; black: string; result: string }) ?? null };
  }));
  return { divisionA: a, divisionB: b, counters, encounters: withGame };
}

export interface NotableCardData {
  move: NotableMoveRowPublic;
  game: GameRow & { division: { code: string; shortName: string; name: string } | null; tournament: { id: number; name: string } | null };
  from: string; to: string;
}

export async function getNotableMovesWithCards(classifications: string[], limit = 100): Promise<NotableCardData[]> {
  if (!isSupabaseConfigured) return [];
  const sb = getSupabase();
  const [nmRes, gamesRes] = await Promise.all([
    sb.from("NotableMove").select("*").in("classification", classifications).limit(limit * 2),
    sb.from("Game").select(`${GAME_LIST_FIELDS},moves`).eq("isGranTournament", false).eq("isTeamChampionship", false),
  ]);
  if (nmRes.error) throw nmRes.error;
  if (gamesRes.error) throw gamesRes.error;
  const gameById = new Map<string, GameRow>();
  for (const g of (gamesRes.data ?? []) as GameRow[]) gameById.set(String(g.id), g);
  const [divisions, tournaments] = await Promise.all([getDivisions(), getTournamentsLight()]);
  const divById = new Map(divisions.map((d) => [d.id, d]));
  const tourById = new Map(tournaments.map((t) => [t.id, t]));
  const out: NotableCardData[] = [];
  for (const nm of (nmRes.data ?? []) as NotableMoveRowPublic[]) {
    const game = gameById.get(String(nm.gameId));
    if (!game) continue;
    let moves: ParsedMove[] = [];
    try { moves = (JSON.parse(game.moves) as { moves: ParsedMove[] }).moves ?? []; } catch { continue; }
    const mv = moves.find((m) => m.ply === nm.ply);
    if (!mv) continue;
    const { moves: _m, ...gameLite } = game;
    const d = game.divisionId != null ? divById.get(game.divisionId) : undefined;
    const t = game.tournamentId != null ? tourById.get(game.tournamentId) : undefined;
    out.push({ move: nm, game: { ...(gameLite as GameRow), division: d ? { code: d.code, shortName: d.shortName, name: d.name } : null, tournament: t ? { id: t.id, name: t.name } : null }, from: mv.from, to: mv.to });
  }
  out.sort((a, b) => {
    const da = a.game.sortDate ?? "", db = b.game.sortDate ?? "";
    if (da !== db) return da < db ? 1 : -1;
    if (a.game.id !== b.game.id) return b.game.id - a.game.id;
    return a.move.ply - b.move.ply;
  });
  return out.slice(0, limit);
}

// ---------------------------------------------------------------------------
// Panel de administración
// ---------------------------------------------------------------------------

export async function getGamesOptions(): Promise<{ id: number; white: string; black: string; label: string; tournamentId: number | null; divisionId: number | null; result: string }[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await getSupabase().from("Game").select("id,white,black,result,tournamentId,divisionId").eq("isGranTournament", false).eq("isTeamChampionship", false).order("id", { ascending: false });
  if (error) throw error;
  return ((data ?? []) as { id: number; white: string; black: string; result: string; tournamentId: number | null; divisionId: number | null }[]).map((g) => ({
    id: g.id, white: g.white, black: g.black, label: `${g.white} vs ${g.black} (${g.result})`, tournamentId: g.tournamentId, divisionId: g.divisionId, result: g.result,
  }));
}

export async function getTournamentsForAdmin(): Promise<
  { id: number; name: string; divisionId: number; date: string | null; location: string | null; finalist1: string | null; finalist2: string | null; result: string | null; champion: string | null; notes: string | null; finalGameId: number | null; gameCount: number }[]
> {
  if (!isSupabaseConfigured) return [];
  const sb = getSupabase();
  const [tourRes, gamesRes] = await Promise.all([
    sb.from("Tournament").select("*").order("sortDate", { ascending: false, nullsFirst: false }).order("id", { ascending: false }),
    sb.from("Game").select("tournamentId"),
  ]);
  if (tourRes.error) throw tourRes.error;
  if (gamesRes.error) throw gamesRes.error;
  const countByTour = new Map<number, number>();
  for (const g of (gamesRes.data ?? []) as { tournamentId: number | null }[]) {
    if (g.tournamentId != null) countByTour.set(g.tournamentId, (countByTour.get(g.tournamentId) ?? 0) + 1);
  }
  return ((tourRes.data ?? []) as Record<string, unknown>[]).map((t) => ({
    id: t.id as number, name: t.name as string, divisionId: t.divisionId as number,
    date: (t.date as string) ?? null, location: (t.location as string) ?? null,
    finalist1: (t.finalist1 as string) ?? null, finalist2: (t.finalist2 as string) ?? null,
    result: (t.result as string) ?? null, champion: (t.champion as string) ?? null,
    notes: (t.notes as string) ?? null, finalGameId: (t.finalGameId as number) ?? null,
    gameCount: countByTour.get(t.id as number) ?? 0,
  }));
}

export async function getAllEncountersForAdmin(): Promise<EncounterRow[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await getSupabase().from("Encounter").select("*")
    .order("sortDate", { ascending: false, nullsFirst: false }).order("id", { ascending: false });
  if (error) throw error;
  return (data ?? []) as EncounterRow[];
}

export async function getGamesListForAdmin(): Promise<(GameListRow & { notableCount: number })[]> {
  const games = await getGamesListWithContext();
  if (games.length === 0) return [];
  const { data, error } = await getSupabase().from("NotableMove").select("gameId");
  if (error) throw error;
  const countByGame = new Map<number, number>();
  for (const r of (data ?? []) as { gameId: number }[]) countByGame.set(r.gameId, (countByGame.get(r.gameId) ?? 0) + 1);
  return games.map((g) => ({ ...g, notableCount: countByGame.get(g.id) ?? 0 }));
}

export async function getAdminStats(): Promise<{
  games: number; tournaments: number; encounters: number; brilliants: number; recent: GameListRow[];
}> {
  if (!isSupabaseConfigured) return { games: 0, tournaments: 0, encounters: 0, brilliants: 0, recent: [] };
  const sb = getSupabase();
  const [games, tournaments, encounters, brilliants, recentQ] = await Promise.all([
    sb.from("Game").select("id", { count: "exact", head: true }).eq("isGranTournament", false).eq("isTeamChampionship", false),
    sb.from("Tournament").select("id", { count: "exact", head: true }),
    sb.from("Encounter").select("id", { count: "exact", head: true }),
    sb.from("NotableMove").select("id", { count: "exact", head: true }).eq("classification", "brilliant"),
    sb.from("Game").select(`${GAME_LIST_FIELDS}`).eq("isGranTournament", false).eq("isTeamChampionship", false).order("createdAt", { ascending: false }).limit(6),
  ]);
  const recent = await (async () => {
    const rows = (recentQ.data ?? []) as GameRow[];
    if (rows.length === 0) return [];
    const [divisions, tournamentsLight] = await Promise.all([getDivisions(), getTournamentsLight()]);
    const divById = new Map(divisions.map((d) => [d.id, d]));
    const tourById = new Map(tournamentsLight.map((t) => [t.id, t]));
    return rows.map((g) => {
      const d = g.divisionId != null ? divById.get(g.divisionId) : undefined;
      const t = g.tournamentId != null ? tourById.get(g.tournamentId) : undefined;
      return { ...g, division: d ? { code: d.code, shortName: d.shortName, name: d.name } : null, tournament: t ? { id: t.id, name: t.name } : null };
    });
  })();
  return { games: games.count ?? 0, tournaments: tournaments.count ?? 0, encounters: encounters.count ?? 0,
    brilliants: brilliants.count ?? 0, recent };
}

export interface AnalysisJobView {
  id: number; status: string; progress: number; total: number; attempts: number; cancelRequested: boolean; error: string | null;
}

export async function getAnalysisState(gameId: number): Promise<{
  game: { analysisStatus: string; analysisEngine: string | null; analysisDepth: number | null; analyzedAt: string | null; analysisError: string | null; accuracyWhite: number | null; accuracyBlack: number | null; analysisStats: string | null; plyCount: number };
  job: AnalysisJobView | null; active: boolean;
} | null> {
  if (!isSupabaseConfigured) return null;
  const sb = getSupabase();
  const [gameRes, jobRes] = await Promise.all([
    sb.from("Game").select("analysisStatus,analysisEngine,analysisDepth,analyzedAt,analysisError,accuracyWhite,accuracyBlack,analysisStats,plyCount").eq("id", gameId).maybeSingle(),
    sb.from("AnalysisJob").select("*").eq("gameId", gameId).order("id", { ascending: false }).limit(1),
  ]);
  if (gameRes.error) throw gameRes.error;
  if (jobRes.error) throw jobRes.error;
  const game = gameRes.data as { analysisStatus: string; analysisEngine: string | null; analysisDepth: number | null; analyzedAt: string | null; analysisError: string | null; accuracyWhite: number | null; accuracyBlack: number | null; analysisStats: string | null; plyCount: number } | null;
  if (!game) return null;
  const rawJob = ((jobRes.data ?? [])[0] ?? null) as { id: number; status: string; progress: number; total: number; attempts: number; cancelRequested: boolean; error: string | null } | null;
  const job: AnalysisJobView | null = rawJob ? { id: rawJob.id, status: rawJob.status, progress: rawJob.progress, total: rawJob.total, attempts: rawJob.attempts, cancelRequested: rawJob.cancelRequested, error: rawJob.error } : null;
  return { game, job, active: job?.status === "pending" || job?.status === "running" };
}
