"use client";

import Link from "next/link";
import { Breadcrumbs, Card, ConfigNotice, EmptyState, Notice, PageContainer, PageTitle } from "@/components/ui";
import { getGranTournamentData } from "@/lib/gran-torneo";
import { useAsyncData } from "@/lib/use-async";

function winner(game: { white: string; black: string; result: string } | undefined) {
  if (!game) return null;
  if (game.result === "1-0") return game.white;
  if (game.result === "0-1") return game.black;
  return null;
}
function GameCard({ title, matchup, gameId, game }: { title: string; matchup: string; gameId: number | null; game?: { id:number; white:string; black:string; result:string } }) {
  const won = winner(game);
  return <div className="rounded-xl border border-line bg-bg2 p-4">
    <p className="text-[11px] font-semibold uppercase tracking-wider text-tx3">{title}</p>
    <p className="mt-1 text-[13px] text-tx2">{matchup}</p>
    {game ? <>
      <p className="mt-3 text-[14px] font-semibold text-tx1">{game.white} <span className="text-tx3">vs</span> {game.black}</p>
      <p className="mt-1 text-[12.5px] text-tx2">Resultado: <span className="font-mono">{game.result}</span>{won ? <span className="text-accenthi"> · Clasifica {won}</span> : <span className="text-amber"> · Pendiente de resultado decisivo</span>}</p>
      <Link href={`/partidas/ver?id=${game.id}`} className="mt-3 inline-flex text-[12.5px] font-semibold text-accent hover:text-accenthi">Reproducir partida →</Link>
    </> : <p className="mt-3 text-[12.5px] text-tx3">Partida aún no publicada.</p>}
  </div>;
}
export function GranTournamentView() {
  const state = useAsyncData(() => getGranTournamentData(), []);
  if (state.phase === "no-config") return <PageContainer><ConfigNotice /></PageContainer>;
  if (state.phase === "error") return <PageContainer><Notice kind="error">No se pudo cargar el Gran Torneo: {state.message}</Notice></PageContainer>;
  if (state.phase === "loading") return <PageContainer><></></PageContainer>;
  const data = state.data;
  if (!data) return <PageContainer><EmptyState title="Gran Torneo todavía no configurado" hint="El administrador debe seleccionar los cuatro representantes y cargar las partidas." /></PageContainer>;
  const {row,games,divisions}=data;
  const division = (id:number|null) => divisions.find(d=>d.id===id)?.shortName ?? "—";
  const s1=winner(games[row.semi1GameId ?? -1]);
  const s2=winner(games[row.semi2GameId ?? -1]);
  const g1=games[row.semi1GameId ?? -1];
  const g2=games[row.semi2GameId ?? -1];
  const gf=games[row.finalGameId ?? -1];
  const reps=[1,2,3,4].map(n=>({n,player:row[`category${n}Player` as "category1Player"],division:division(row[`category${n}DivisionId` as "category1DivisionId"])}));
  return <PageContainer>
    <Breadcrumbs items={[{label:"Inicio",href:"/"},{label:"Gran Torneo"}]} />
    <PageTitle title="Gran Torneo" subtitle="Eliminatorias entre los ganadores de las cuatro categorías." />
    <Card>
      <h2 className="text-[14px] font-semibold text-tx1">Representantes clasificados</h2>
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {reps.map(r=><div key={r.n} className="rounded-lg border border-line bg-bg3 p-3">
          <p className="text-[11px] uppercase tracking-wide text-tx3">Categoría {r.n} · {r.division}</p>
          <p className="mt-1 text-[14px] font-semibold text-tx1">{r.player || "Por definir"}</p>
        </div>)}
      </div>
    </Card>
    <div className="mt-6">
      <h2 className="mb-3 text-[16px] font-semibold text-tx1">Cuadro de eliminatorias</h2>
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <GameCard title="Semifinal 1" matchup={`${row.category1Player || "Categoría 1"} vs ${row.category2Player || "Categoría 2"}`} gameId={row.semi1GameId} game={g1}/>
        <GameCard title="Semifinal 2" matchup={`${row.category3Player || "Categoría 3"} vs ${row.category4Player || "Categoría 4"}`} gameId={row.semi2GameId} game={g2}/>
      </div>
      <div className="mx-auto my-3 max-w-[520px] text-center text-[12px] text-tx3">Los ganadores de ambas semifinales avanzan a la final.</div>
      <div className="mx-auto max-w-[520px]">
        <GameCard title="Gran Final" matchup={`${s1 ?? "Ganador semifinal 1"} vs ${s2 ?? "Ganador semifinal 2"}`} gameId={row.finalGameId} game={gf}/>
      </div>
      {winner(gf) ? <div className="mt-4 rounded-xl border border-accent/30 bg-accent/5 p-4 text-center">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-accenthi">Campeón del Gran Torneo</p>
        <p className="mt-1 flex items-center justify-center gap-2 text-[22px] font-bold text-tx1">{winner(gf)}<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#D9A521" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-label="Campeón" role="img"><path d="m12 5.75l-3.614 6L3 8.25l1.5 10h15l1.5-10l-5.386 3.5Z" /></svg></p>
      </div> : null}
    </div>
  </PageContainer>;
}
