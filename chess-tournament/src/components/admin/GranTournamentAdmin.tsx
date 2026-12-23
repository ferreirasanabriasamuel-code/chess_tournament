"use client";

import Link from "next/link";
import { useState } from "react";
import { buttonClass, Notice } from "@/components/ui";
import { getSupabase, supabaseErrorMessage } from "@/lib/supabase";
import type { GranTournamentData } from "@/lib/gran-torneo";

const labelCls = "mb-1 block text-[11.5px] font-semibold uppercase tracking-[0.06em] text-tx2";
const inputCls = "h-[38px] w-full rounded-lg border border-linest bg-bg3 px-3 text-[13px] text-tx1 focus:border-accent focus:outline-none";
const stages = [
  { key: "semi1GameId", label: "Semifinal 1", hint: "Categoría 1 vs Categoría 2" },
  { key: "semi2GameId", label: "Semifinal 2", hint: "Categoría 3 vs Categoría 4" },
  { key: "finalGameId", label: "Final", hint: "Ganadores de las semifinales" },
] as const;
type StageKey = typeof stages[number]["key"];

function winner(game: { white: string; black: string; result: string } | undefined) {
  if (!game) return null;
  if (game.result === "1-0") return game.white;
  if (game.result === "0-1") return game.black;
  return null;
}

export function GranTournamentAdmin({ data, reload }: { data: GranTournamentData; reload: () => void }) {
  const [row, setRow] = useState(data.row);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  function setRep(n: 1 | 2 | 3 | 4, field: "DivisionId" | "Player", value: string) {
    setRow((prev) => ({ ...prev, [`category${n}${field}`]: field === "DivisionId" ? (value ? Number(value) : null) : value }));
    setSaved(false);
  }
  async function save() {
    setBusy(true); setError(null); setSaved(false);
    try {
      const representatives = [
        { n: 1, divisionId: row.category1DivisionId, player: row.category1Player },
        { n: 2, divisionId: row.category2DivisionId, player: row.category2Player },
        { n: 3, divisionId: row.category3DivisionId, player: row.category3Player },
        { n: 4, divisionId: row.category4DivisionId, player: row.category4Player },
      ];
      for (const rep of representatives) {
        if (!rep.divisionId || !rep.player?.trim()) {
          throw new Error(`Completa la división y el jugador representante de la categoría ${rep.n}.`);
        }
      }
      const representativesChanged =
        row.category1DivisionId !== data.row.category1DivisionId || row.category1Player?.trim() !== data.row.category1Player?.trim() ||
        row.category2DivisionId !== data.row.category2DivisionId || row.category2Player?.trim() !== data.row.category2Player?.trim() ||
        row.category3DivisionId !== data.row.category3DivisionId || row.category3Player?.trim() !== data.row.category3Player?.trim() ||
        row.category4DivisionId !== data.row.category4DivisionId || row.category4Player?.trim() !== data.row.category4Player?.trim();
      const patch: Record<string, unknown> = {
        category1DivisionId: row.category1DivisionId, category1Player: row.category1Player?.trim(),
        category2DivisionId: row.category2DivisionId, category2Player: row.category2Player?.trim(),
        category3DivisionId: row.category3DivisionId, category3Player: row.category3Player?.trim(),
        category4DivisionId: row.category4DivisionId, category4Player: row.category4Player?.trim(),
        updatedAt: new Date().toISOString(),
      };
      if (representativesChanged) {
        const oldIds = [data.row.semi1GameId, data.row.semi2GameId, data.row.finalGameId].filter((id): id is number => id != null);
        if (oldIds.length) {
          const { error: unmarkError } = await getSupabase().from("Game").update({ isGranTournament: false }).in("id", oldIds);
          if (unmarkError) throw unmarkError;
        }
        patch.semi1GameId = null; patch.semi2GameId = null; patch.finalGameId = null;
      }
      const { error: updateError } = await getSupabase().from("GranTournament").update(patch).eq("id", 1);
      if (updateError) throw updateError;
      setSaved(true); reload();
    } catch (e) { setError(supabaseErrorMessage(e)); }
    finally { setBusy(false); }
  }
  const reps = [
    { n: 1, divisionId: row.category1DivisionId, player: row.category1Player ?? "" },
    { n: 2, divisionId: row.category2DivisionId, player: row.category2Player ?? "" },
    { n: 3, divisionId: row.category3DivisionId, player: row.category3Player ?? "" },
    { n: 4, divisionId: row.category4DivisionId, player: row.category4Player ?? "" },
  ];
  const divisionName = (id: number | null) => data.divisions.find((d) => d.id === id)?.shortName ?? "—";
  const semi1Winner = winner(data.games[row.semi1GameId ?? -1]);
  const semi2Winner = winner(data.games[row.semi2GameId ?? -1]);

  async function removeGame(key: StageKey) {
    const gameId = row[key];
    if (gameId) {
      const { error: markError } = await getSupabase().from("Game").update({ isGranTournament: false }).eq("id", gameId);
      if (markError) { setError(supabaseErrorMessage(markError)); return; }
    }
    const patch: Record<string, unknown> = { [key]: null, updatedAt: new Date().toISOString() };
    if (key !== "finalGameId" && row.finalGameId) {
      const { error: finalError } = await getSupabase().from("Game").update({ isGranTournament: false }).eq("id", row.finalGameId);
      if (finalError) { setError(supabaseErrorMessage(finalError)); return; }
      patch.finalGameId = null;
    }
    const { error: updateError } = await getSupabase().from("GranTournament").update(patch).eq("id", 1);
    if (updateError) { setError(supabaseErrorMessage(updateError)); return; }
    reload();
  }

  return <div className="flex flex-col gap-6">
    <section className="rounded-xl border border-line bg-bg2 p-4 sm:p-5">
      <h2 className="text-[16px] font-semibold text-tx1">Representantes de cada categoría</h2>
      <p className="mt-1 text-[13px] leading-5 text-tx2">Selecciona si clasifica la división A o B de cada categoría e indica el jugador ganador que la representará.</p>
      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        {reps.map(({n,divisionId,player}) => <div key={n} className="rounded-lg border border-line bg-bg3 p-3">
          <p className="mb-3 text-[13px] font-semibold text-tx1">Categoría {n}</p>
          <label className={labelCls}>División clasificada</label>
          <select className={inputCls} value={String(divisionId ?? "")} onChange={(e) => setRep(n as 1|2|3|4,"DivisionId",e.target.value)}>
            <option value="">Seleccionar A o B</option>
            {data.divisions.filter((d) => d.categoryNumber === n).map((d) => <option key={d.id} value={d.id}>{d.shortName} — {d.name}</option>)}
          </select>
          <label className={`${labelCls} mt-3`}>Jugador representante</label>
          <input className={inputCls} value={player} placeholder="Nombre del ganador" onChange={(e) => setRep(n as 1|2|3|4,"Player",e.target.value)} />
        </div>)}
      </div>
      {error ? <div className="mt-3"><Notice kind="error">{error}</Notice></div> : null}
      {saved ? <div className="mt-3"><Notice kind="success">Representantes guardados.</Notice></div> : null}
      <div className="mt-4"><button type="button" className={buttonClass("primary")} disabled={busy} onClick={save}>{busy ? "Guardando…" : "Guardar representantes"}</button></div>
    </section>

    <section className="rounded-xl border border-line bg-bg2 p-4 sm:p-5">
      <h2 className="text-[16px] font-semibold text-tx1">Partidas eliminatorias</h2>
      <p className="mt-1 text-[13px] text-tx2">Importa una partida PGN decisiva para cada fase. El ganador avanza automáticamente según el resultado del PGN; los empates no se aceptan.</p>
      <div className="mt-4 flex flex-col gap-3">
        {stages.map((stage) => {
          const gameId = row[stage.key];
          const game = gameId ? data.games[gameId] : undefined;
          return <div key={stage.key} className="rounded-lg border border-line bg-bg3 p-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[13.5px] font-semibold text-tx1">{stage.label}</p>
                <p className="text-[12px] text-tx3">{stage.hint}</p>
                {game ? <p className="mt-2 text-[13px] text-tx1">{game.white} vs {game.black} · {game.result} {winner(game) ? <span className="text-accenthi">· Avanza: {winner(game)}</span> : <span className="text-amber">· Resultado no decisivo</span>}</p> : <p className="mt-2 text-[12.5px] text-tx3">Todavía no hay partida cargada.</p>}
              </div>
              <div className="flex flex-wrap gap-2">
                <Link className={buttonClass("secondary")} href={`/admin/gran-torneo/importar?stage=${stage.key}`}>{game ? "Reemplazar PGN" : "Importar PGN"}</Link>
                {game ? <Link className={buttonClass("ghost")} href={`/partidas/ver?id=${game.id}`}>Ver partida</Link> : null}
                {game ? <button className={buttonClass("ghost")} type="button" onClick={() => void removeGame(stage.key)}>Quitar</button> : null}
              </div>
            </div>
          </div>;
        })}
      </div>
      <div className="mt-4 rounded-lg border border-accent/20 bg-accent/5 p-3 text-[12.5px] leading-5 text-tx2">
        Semifinal 1: {row.category1Player || "Categoría 1"} ({divisionName(row.category1DivisionId)}) vs {row.category2Player || "Categoría 2"} ({divisionName(row.category2DivisionId)}).<br/>
        Semifinal 2: {row.category3Player || "Categoría 3"} ({divisionName(row.category3DivisionId)}) vs {row.category4Player || "Categoría 4"} ({divisionName(row.category4DivisionId)}).<br/>
        Final: {semi1Winner ?? "Ganador semifinal 1"} vs {semi2Winner ?? "Ganador semifinal 2"}.
      </div>
    </section>
  </div>;
}
