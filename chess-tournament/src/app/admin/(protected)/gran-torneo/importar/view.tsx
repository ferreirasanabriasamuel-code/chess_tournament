"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { ImportFlow } from "@/components/admin/ImportFlow";
import { Notice, PageContainer } from "@/components/ui";
import { getSupabase } from "@/lib/supabase";

const stages = {
  semi1GameId: "Semifinal 1",
  semi2GameId: "Semifinal 2",
  finalGameId: "Gran Final",
} as const;
type Stage = keyof typeof stages;

function getWinner(game: { white: string; black: string; result: string }) {
  return game.result === "1-0" ? game.white : game.result === "0-1" ? game.black : null;
}

export function GranTournamentImportView() {
  const params = useSearchParams();
  const router = useRouter();
  const stage = params.get("stage") as Stage | null;
  const [expected, setExpected] = useState<[string, string] | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!stage || !(stage in stages)) { setLoadError("Fase de Gran Torneo no válida."); setLoading(false); return; }
      try {
        const sb = getSupabase();
        const { data: row, error } = await sb.from("GranTournament").select("*").eq("id", 1).maybeSingle();
        if (error) throw error;
        if (!row) throw new Error("No existe la configuración del Gran Torneo.");
        let players: [string, string] | null = null;
        if (stage === "semi1GameId") players = [row.category1Player ?? "", row.category2Player ?? ""];
        if (stage === "semi2GameId") players = [row.category3Player ?? "", row.category4Player ?? ""];
        if (stage === "finalGameId") {
          if (!row.semi1GameId || !row.semi2GameId) throw new Error("Primero debes importar las dos semifinales.");
          const { data: games, error: gamesError } = await sb.from("Game").select("id,white,black,result").in("id", [row.semi1GameId, row.semi2GameId]);
          if (gamesError) throw gamesError;
          const byId = new Map((games ?? []).map((g) => [g.id, g]));
          const a = byId.get(row.semi1GameId); const b = byId.get(row.semi2GameId);
          if (!a || !b || !getWinner(a) || !getWinner(b)) throw new Error("Las dos semifinales deben tener un resultado decisivo antes de importar la final.");
          players = [getWinner(a)!, getWinner(b)!];
        }
        if (!players?.[0]?.trim() || !players?.[1]?.trim()) throw new Error("Completa y guarda los representantes de esta fase antes de importar su PGN.");
        if (active) { setExpected(players); setLoading(false); }
      } catch (e) {
        if (active) { setLoadError(e instanceof Error ? e.message : "No se pudieron cargar los jugadores."); setLoading(false); }
      }
    }
    void load();
    return () => { active = false; };
  }, [stage]);

  if (!stage || !(stage in stages)) return <PageContainer><Notice kind="error">Fase de Gran Torneo no válida.</Notice><Link href="/admin/gran-torneo" className="mt-3 inline-block text-accent">Volver al Gran Torneo</Link></PageContainer>;
  const stageKey = stage as Stage;

  async function attach(gameId: number) {
    const sb = getSupabase();
    const { data: current, error: readError } = await sb.from("GranTournament").select("semi1GameId,semi2GameId,finalGameId").eq("id", 1).single();
    if (readError) throw readError;
    const previousId = current[stageKey] as number | null;
    if (previousId && previousId !== gameId) {
      const { error: oldError } = await sb.from("Game").update({ isGranTournament: false }).eq("id", previousId);
      if (oldError) throw oldError;
    }
    const update: Record<string, unknown> = { [stageKey]: gameId, updatedAt: new Date().toISOString() };
    if (stageKey !== "finalGameId" && current.finalGameId) {
      const { error: finalError } = await sb.from("Game").update({ isGranTournament: false }).eq("id", current.finalGameId);
      if (finalError) throw finalError;
      update.finalGameId = null;
    }
    const { error: markError } = await sb.from("Game").update({ isGranTournament: true }).eq("id", gameId);
    if (markError) throw markError;
    const { error } = await sb.from("GranTournament").update(update).eq("id", 1);
    if (error) throw error;
    router.push("/admin/gran-torneo");
    router.refresh();
  }

  return <PageContainer>
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div><p className="text-[11px] font-semibold uppercase tracking-wider text-accent">Gran Torneo</p><h1 className="mt-1 text-[21px] font-semibold text-tx1">Importar · {stages[stageKey]}</h1></div>
      <Link href="/admin/gran-torneo" className="text-[13px] font-medium text-tx2 hover:text-tx1">← Volver al cuadro</Link>
    </div>
    {loading ? <p className="text-[13px] text-tx3">Comprobando participantes…</p>
      : loadError ? <Notice kind="error">{loadError}</Notice>
      : <ImportFlow divisions={[]} tournaments={[]} encounters={[]} granTournamentMode expectedPlayers={expected} onImported={attach} />}
  </PageContainer>;
}
