"use client";

import { getSupabase } from "@/lib/supabase";
import { splitPgnGames, parsePgnGame } from "@/lib/pgn/parser";
import { buildImportPayload, isImportable } from "@/lib/import-shared";
import { triggerAnalysisWorkflow } from "@/lib/analysis-trigger";

export type TeamRow = {
  id: string; category: number; side: "A" | "B"; name: string; logoUrl: string | null;
};
export type PlayerRow = {
  id: string; teamId: string; name: string; lichessUsername: string | null; sortOrder: number;
};
export type TeamGameRow = {
  id: string; roundNo: number; category: number; playerAId: string; playerBId: string;
  gameId: number; teamAColor: "white" | "black";
  game: { id: number; white: string; black: string; result: string; date: string | null };
};
export type StandingRow = {
  teamId: string; category: number; side: "A" | "B"; name: string; logoUrl: string | null;
  j1: number; j2: number; j3: number; total: number; gamesPlayed: number;
};
export type ChampionshipData = {
  teams: TeamRow[]; players: PlayerRow[]; games: TeamGameRow[]; standings: StandingRow[];
};

export async function getTeamChampionshipData(): Promise<ChampionshipData> {
  const sb = getSupabase();
  const [teams, players, games, standings] = await Promise.all([
    sb.from("TeamChampionshipTeam").select("id,category,side,name,logoUrl").order("category").order("side"),
    sb.from("TeamChampionshipPlayer").select("id,teamId,name,lichessUsername,sortOrder").order("sortOrder"),
    sb.from("TeamChampionshipGame").select("id,roundNo,category,playerAId,playerBId,gameId,teamAColor,game:Game!TeamChampionshipGame_gameId_fkey(id,white,black,result,date)").order("roundNo").order("category"),
    sb.from("TeamChampionshipStandings").select("*").order("category").order("side"),
  ]);
  for (const q of [teams, players, games, standings]) if (q.error) throw q.error;
  const gameRows = (games.data ?? []) as unknown as Array<
    Omit<TeamGameRow, "game"> & { game: TeamGameRow["game"] | TeamGameRow["game"][] | null }
  >;
  const normalizedGames = gameRows.flatMap(({ game, ...row }) => {
    const linkedGame = Array.isArray(game) ? game[0] : game;
    return linkedGame ? [{ ...row, game: linkedGame }] : [];
  });
  return {
    teams: (teams.data ?? []) as TeamRow[],
    players: (players.data ?? []) as PlayerRow[],
    games: normalizedGames,
    standings: (standings.data ?? []) as StandingRow[],
  };
}

export async function saveTeam(teamId: string, name: string) {
  const clean = name.trim();
  if (!clean) throw new Error("El equipo necesita un nombre.");
  const { error } = await getSupabase().from("TeamChampionshipTeam").update({ name: clean }).eq("id", teamId);
  if (error) throw error;
}

export async function saveTeamPlayers(teamId: string, lichessUsernames: string[]) {
  if (lichessUsernames.length !== 5) {
    throw new Error("El equipo debe tener cinco puestos de jugadores.");
  }

  const clean = lichessUsernames.map((username) => username.trim().replace(/^@/, ""));
  const sb = getSupabase();

  // Los puestos vacíos se permiten: así se puede guardar el equipo por partes.
  // Primero se eliminan únicamente los puestos que el administrador dejó vacíos.
  for (const [index, username] of clean.entries()) {
    if (!username) {
      const { error } = await sb.from("TeamChampionshipPlayer")
        .delete().eq("teamId", teamId).eq("sortOrder", index + 1);
      if (error) throw error;
    }
  }

  const rows = clean.flatMap((username, index) =>
    username ? [{ teamId, name: username, lichessUsername: username, sortOrder: index + 1 }] : []
  );
  if (rows.length) {
    const { error } = await sb.from("TeamChampionshipPlayer")
      .upsert(rows, { onConflict: "teamId,sortOrder" });
    if (error) throw error;
  }
}

export async function uploadTeamLogo(teamId: string, file: File): Promise<string> {
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
    throw new Error("Usa una imagen PNG, JPG o WebP.");
  }
  if (file.size > 2 * 1024 * 1024) throw new Error("El escudo no puede superar 2 MB.");
  const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const path = `${teamId}/logo-${Date.now()}.${ext}`;
  const sb = getSupabase();
  const { error: uploadError } = await sb.storage.from("team-championship-logos")
    .upload(path, file, { contentType: file.type, upsert: true });
  if (uploadError) throw uploadError;
  const { data } = sb.storage.from("team-championship-logos").getPublicUrl(path);
  const { error } = await sb.from("TeamChampionshipTeam").update({ logoUrl: data.publicUrl }).eq("id", teamId);
  if (error) throw error;
  return data.publicUrl;
}

export async function registerTeamChampionshipPgn(input: {
  roundNo: number; category: number; playerA: PlayerRow; playerB: PlayerRow; rawPgn: string;
}): Promise<number> {
  const blocks = splitPgnGames(input.rawPgn);
  if (blocks.length !== 1) throw new Error("Sube un PGN con una sola partida para este cruce.");
  const parsed = parsePgnGame(blocks[0]);
  if (!isImportable(parsed)) throw new Error(parsed.errors[0] ?? "El PGN no contiene una partida válida.");
  if (!["1-0", "0-1", "1/2-1/2"].includes(parsed.result)) {
    throw new Error("La partida debe tener resultado final: 1-0, 0-1 o tablas.");
  }
  const actual = [parsed.headers.White, parsed.headers.Black].map((name) => (name ?? "").trim().toLocaleLowerCase());
  const expected = [input.playerA.lichessUsername, input.playerB.lichessUsername].map((name) => (name ?? "").trim().toLocaleLowerCase());
  if (actual.length !== 2 || expected.some((name) => !name) || !expected.every((name) => actual.includes(name))) {
    throw new Error(`Los usuarios de Lichess del PGN deben coincidir con ${input.playerA.lichessUsername} y ${input.playerB.lichessUsername}.`);
  }

  const sb = getSupabase();
  const payload = await buildImportPayload({ parsed, rawPgn: blocks[0].raw, divisionId: null, tournamentId: null, encounterId: null, isFinal: false });
  const { data: existing, error: lookupError } = await sb.from("Game").select("id").eq("pgnHash", payload.game.pgnHash).maybeSingle();
  if (lookupError) throw lookupError;
  let gameId = (existing as { id: number } | null)?.id;
  if (!gameId) {
    const { data, error } = await sb.rpc("import_game", { p: payload });
    if (error) throw error;
    const result = (data ?? {}) as { ok?: boolean; duplicate?: boolean; id?: number; error?: string };
    if (result.ok === false || !result.id) throw new Error(result.error ?? "No se pudo guardar la partida.");
    gameId = result.id;
    const trigger = await triggerAnalysisWorkflow();
    if (!trigger.ok && trigger.note) console.warn(trigger.note);
  }
  const { error: flagError } = await sb.from("Game").update({ isTeamChampionship: true }).eq("id", gameId);
  if (flagError) throw flagError;
  const { error: linkError } = await sb.from("TeamChampionshipGame").insert({
    roundNo: input.roundNo, category: input.category, playerAId: input.playerA.id,
    playerBId: input.playerB.id, gameId, teamAColor: "white",
  });
  if (linkError) throw linkError;
  return gameId;
}
