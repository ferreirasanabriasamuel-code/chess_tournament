import { getSupabase, isSupabaseConfigured } from "./supabase";
import { getDivisions, type DivisionRow } from "./db";

export interface GranTournamentRow {
  id: number;
  category1DivisionId: number | null; category1Player: string | null;
  category2DivisionId: number | null; category2Player: string | null;
  category3DivisionId: number | null; category3Player: string | null;
  category4DivisionId: number | null; category4Player: string | null;
  semi1GameId: number | null; semi2GameId: number | null; finalGameId: number | null;
}
export interface GranTournamentGame {
  id: number; white: string; black: string; result: string; date: string | null;
}
export interface GranTournamentData {
  row: GranTournamentRow;
  divisions: DivisionRow[];
  games: Record<number, GranTournamentGame>;
}
export async function getGranTournamentData(): Promise<GranTournamentData | null> {
  if (!isSupabaseConfigured) return null;
  const sb = getSupabase();
  const [rowRes, divisions] = await Promise.all([
    sb.from("GranTournament").select("*").eq("id", 1).maybeSingle(),
    getDivisions(),
  ]);
  if (rowRes.error) throw rowRes.error;
  if (!rowRes.data) return null;
  const row = rowRes.data as GranTournamentRow;
  const ids = [row.semi1GameId, row.semi2GameId, row.finalGameId].filter((id): id is number => id != null);
  let games: Record<number, GranTournamentGame> = {};
  if (ids.length) {
    const { data, error } = await sb.from("Game").select("id,white,black,result,date").in("id", ids);
    if (error) throw error;
    games = Object.fromEntries(((data ?? []) as GranTournamentGame[]).map((g) => [g.id, g]));
  }
  return { row, divisions, games };
}
