"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Breadcrumbs, PageContainer } from "@/components/ui";
import { useAsyncData } from "@/lib/use-async";
import { getTeamChampionshipData } from "@/lib/team-championship";

const rounds = [
  { id: 1, label: "Jornada 1", clock: "3 + 0" },
  { id: 2, label: "Jornada 2", clock: "5 + 0" },
  { id: 3, label: "Jornada 3", clock: "10 + 0" },
] as const;

export function GranTournamentView() {
  const [round, setRound] = useState(1);
  const [category, setCategory] = useState(1);
  const state = useAsyncData(() => getTeamChampionshipData(), []);

  const currentGames = useMemo(() => state.phase === "ready"
    ? state.data.games.filter((game) => game.roundNo === round && game.category === category)
    : [], [state, round, category]);

  if (state.phase === "loading") return <PageContainer><div className="h-48 animate-pulse rounded-3xl bg-bg2" /></PageContainer>;
  if (state.phase === "error") return <PageContainer><p className="rounded-xl border border-red-500/30 bg-red-950/20 p-4 text-sm text-red-300">No se pudo cargar el campeonato: {state.message}</p></PageContainer>;
  if (state.phase === "no-config") return <PageContainer><p className="rounded-xl border border-line bg-bg2 p-4 text-sm text-tx2">El campeonato estará disponible cuando se configure la base de datos.</p></PageContainer>;

  const { teams, players, standings } = state.data;
  const team = (cat: number, side: "A" | "B") => teams.find((item) => item.category === cat && item.side === side);
  const player = (id: string) => players.find((item) => item.id === id)?.name ?? "Jugador";
  const categoryStandings = standings.filter((item) => item.category === category);
  const roundCount = state.data.games.filter((item) => item.roundNo === round).length;
  const totalCount = state.data.games.length;

  return (
    <PageContainer>
      <Breadcrumbs items={[{ label: "Inicio", href: "/" }, { label: "Campeonato por Equipos" }]} />
      <div className="team-championship-hero relative mb-6 overflow-hidden rounded-[28px] border border-red-500/25 p-5 sm:p-8">
        <div className="team-championship-glint pointer-events-none absolute -right-12 -top-20 h-64 w-64 rounded-full border border-red-300/20" />
        <div className="team-championship-glint pointer-events-none absolute right-16 top-8 h-28 w-28 rounded-full border border-red-200/10" />
        <div className="relative">
          <p className="text-[10px] font-extrabold uppercase tracking-[.22em] text-red-300">Sol de Dama · Edición especial</p>
          <h1 className="mt-2 text-3xl font-black tracking-tight text-white sm:text-4xl">Campeonato <span className="text-red-400">por Equipos</span></h1>
          <div className="mt-5 grid grid-cols-3 gap-2 sm:max-w-[520px]">
            <div className="rounded-xl border border-white/10 bg-black/20 px-3 py-3"><b className="block text-xl text-white">8</b><span className="text-[10px] text-red-100/70">Equipos</span></div>
            <div className="rounded-xl border border-white/10 bg-black/20 px-3 py-3"><b className="block text-xl text-white">300</b><span className="text-[10px] text-red-100/70">Partidas previstas</span></div>
            <div className="rounded-xl border border-white/10 bg-black/20 px-3 py-3"><b className="block text-xl text-white">{totalCount}</b><span className="text-[10px] text-red-100/70">Registradas</span></div>
          </div>
        </div>
      </div>

      <section className="mb-7">
        <div className="mb-3 flex items-end justify-between gap-3">
          <div><p className="text-[10px] font-bold uppercase tracking-[.18em] text-red-400">Clasificación general</p><h2 className="text-xl font-extrabold text-tx1">Tabla de puntos</h2></div>
          <span className="text-[10px] text-tx3">½ punto · empate</span>
        </div>
        <div className="overflow-x-auto rounded-2xl border border-red-500/20 bg-bg2">
          <table className="w-full min-w-[570px] text-left text-[12px]">
            <thead className="bg-red-950/30 text-red-200/75"><tr><th className="px-3 py-3">Equipo</th><th className="px-2 py-3 text-center">J1</th><th className="px-2 py-3 text-center">J2</th><th className="px-2 py-3 text-center">J3</th><th className="px-3 py-3 text-right">Total</th></tr></thead>
            <tbody className="divide-y divide-line">
              {standings.map((row) => (
                <tr key={row.teamId} className="transition-colors hover:bg-red-500/[.045]">
                  <td className="px-3 py-3"><div className="flex items-center gap-2.5">
                    {row.logoUrl ? <img src={row.logoUrl} alt="" className="h-8 w-8 rounded-lg border border-line object-cover" /> : <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-red-500/25 bg-red-950/30 text-[10px] font-black text-red-300">{row.category}{row.side}</span>}
                    <span><b className="block text-tx1">{row.name}</b><small className="text-tx3">Categoría {row.category} · {row.side}</small></span>
                  </div></td>
                  <td className="px-2 py-3 text-center font-mono text-tx2">{Number(row.j1).toFixed(1).replace(".0","")}</td>
                  <td className="px-2 py-3 text-center font-mono text-tx2">{Number(row.j2).toFixed(1).replace(".0","")}</td>
                  <td className="px-2 py-3 text-center font-mono text-tx2">{Number(row.j3).toFixed(1).replace(".0","")}</td>
                  <td className="px-3 py-3 text-right font-mono text-base font-black text-red-400">{Number(row.total).toFixed(1).replace(".0","")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mb-7">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div><p className="text-[10px] font-bold uppercase tracking-[.18em] text-red-400">Calendario</p><h2 className="text-xl font-extrabold text-tx1">Jornadas</h2></div>
          <span className="text-[11px] text-tx3">{roundCount} / 100 partidas de esta jornada</span>
        </div>
        <div className="mb-3 grid grid-cols-3 gap-2">
          {rounds.map((item) => <button key={item.id} type="button" onClick={() => setRound(item.id)} className={`rounded-xl border px-3 py-3 text-left transition ${round === item.id ? "border-red-500/60 bg-red-950/35 shadow-[0_0_22px_rgba(220,38,38,.12)]" : "border-line bg-bg2 hover:border-red-500/30"}`}>
            <span className="block text-[10px] font-bold uppercase tracking-wider text-red-400">0{item.id}</span><b className="mt-1 block text-sm text-tx1">{item.label}</b><span className="mt-1 block text-[10px] text-tx3">{item.clock}</span>
          </button>)}
        </div>
        <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
          {[1,2,3,4].map((item) => <button key={item} type="button" onClick={() => setCategory(item)} className={`shrink-0 rounded-lg border px-4 py-2 text-xs font-bold ${category === item ? "border-red-500/60 bg-red-950/35 text-red-300" : "border-line bg-bg2 text-tx2"}`}>Categoría {item}</button>)}
        </div>
        <article className="overflow-hidden rounded-2xl border border-line bg-bg2">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <div className="flex items-center gap-2"><span className="rounded-lg bg-red-950/40 px-2 py-1 text-xs font-black text-red-300">{category}A</span><b className="text-sm text-tx1">vs</b><span className="rounded-lg bg-red-950/40 px-2 py-1 text-xs font-black text-red-300">{category}B</span></div>
            <span className="text-[10px] text-tx3">{currentGames.length}/25 partidas</span>
          </div>
          <div className="divide-y divide-line">
            {currentGames.length === 0 ? <p className="px-4 py-8 text-center text-sm text-tx3">Todavía no hay partidas registradas en esta categoría.</p> : currentGames.map((game) => (
              <Link key={game.id} href={`/partidas/ver?id=${game.gameId}`} className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-red-500/[.04]">
                <span className="min-w-0 flex-1 truncate text-[12px] text-tx1">{player(game.playerAId)} <span className="px-1 text-red-400">vs</span> {player(game.playerBId)}</span>
                <span className="shrink-0 rounded-lg bg-bg3 px-2.5 py-1.5 font-mono text-[11px] font-bold text-tx2">{game.game.result === "1/2-1/2" ? "½–½" : game.game.result}</span>
                <span className="shrink-0 text-[10px] text-red-400">Ver partida ↗</span>
              </Link>
            ))}
          </div>
        </article>
      </section>

      <section>
        <div className="mb-3"><h2 className="text-xl font-extrabold text-tx1">Equipos</h2><p className="text-[11px] text-tx3">Cinco titulares por equipo · escudo cuadrado</p></div>
        <div className="grid gap-3 sm:grid-cols-2">
          {teams.map((item) => {
            const roster = players.filter((p) => p.teamId === item.id).sort((a,b) => a.sortOrder-b.sortOrder);
            return <article key={item.id} className="flex gap-3 rounded-2xl border border-line bg-bg2 p-3">
              {item.logoUrl ? <img src={item.logoUrl} alt={`Escudo ${item.name}`} className="h-14 w-14 rounded-xl border border-line object-cover" /> : <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-dashed border-red-500/35 bg-red-950/20 text-sm font-black text-red-300">{item.category}{item.side}</div>}
              <div className="min-w-0"><p className="text-[9px] font-bold uppercase tracking-wider text-red-400">Categoría {item.category} · Equipo {item.side}</p><h3 className="truncate text-sm font-bold text-tx1">{item.name}</h3>
                <div className="mt-1 flex flex-wrap gap-x-2 text-[10px] text-tx3">{roster.length ? roster.map((p) => <span key={p.id}>{p.sortOrder}. {p.name}</span>) : <span>Plantilla pendiente</span>}</div>
              </div>
            </article>;
          })}
        </div>
      </section>
    </PageContainer>
  );
}
