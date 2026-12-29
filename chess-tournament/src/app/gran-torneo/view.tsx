"use client";

import { useState } from "react";
import { Breadcrumbs, PageContainer } from "@/components/ui";

type StageId = "j1" | "j2" | "j3";

const stages: { id: StageId; label: string; time: string; note: string }[] = [
  { id: "j1", label: "Jornada 1", time: "3 + 0", note: "Primera jornada clasificatoria" },
  { id: "j2", label: "Jornada 2", time: "5 + 0", note: "Segunda jornada clasificatoria" },
  { id: "j3", label: "Jornada 3", time: "10 + 0", note: "Última jornada clasificatoria" },
];

const categories = [1, 2, 3, 4] as const;
const teams = categories.flatMap((category) => [
  { code: `${category}A`, category, side: "A" },
  { code: `${category}B`, category, side: "B" },
]);

function TeamBadge({ code }: { code: string }) {
  return (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#9f252d]/35 bg-[#7f171f]/15 text-sm font-extrabold text-[#e05252]">
      {code}
    </span>
  );
}

function MatchCard({ category, stage }: { category: number; stage: StageId }) {
  return (
    <article className="rounded-2xl border border-line bg-bg2 p-4 transition-colors hover:border-[#9f252d]/45">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#d04444]">Categoría {category}</p>
          <h3 className="mt-0.5 text-sm font-bold text-tx1">Enfrentamiento {category}</h3>
        </div>
        <span className="rounded-full border border-[#9f252d]/30 bg-[#7f171f]/10 px-2.5 py-1 text-[10px] font-semibold text-[#e05252]">Pendiente</span>
      </div>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <TeamBadge code={`${category}A`} />
          <div className="min-w-0"><p className="truncate text-[12px] font-bold text-tx1">Equipo {category}A</p><p className="text-[10px] text-tx3">5 jugadores</p></div>
        </div>
        <span className="text-[10px] font-black tracking-wider text-[#d04444]">VS</span>
        <div className="flex min-w-0 items-center justify-end gap-2 text-right">
          <div className="min-w-0"><p className="truncate text-[12px] font-bold text-tx1">Equipo {category}B</p><p className="text-[10px] text-tx3">5 jugadores</p></div>
          <TeamBadge code={`${category}B`} />
        </div>
      </div>
      <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-[10px] text-tx3">
        <span>5 partidas individuales</span>
        <span>{stage.toUpperCase()} · {stages.find((s) => s.id === stage)?.time}</span>
      </div>
    </article>
  );
}

function TeamCard({ code, category, side }: { code: string; category: number; side: string }) {
  return (
    <article className="flex items-center gap-3 rounded-xl border border-line bg-bg2 px-3 py-3">
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-dashed border-[#9f252d]/45 bg-[#7f171f]/10 text-[#d04444]">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M12 3 20 6v6c0 4.5-3.4 7.7-8 9-4.6-1.3-8-4.5-8-9V6l8-3Z"/><path d="M9 12h6M12 9v6"/></svg>
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[9px] font-semibold uppercase tracking-[.14em] text-tx3">Categoría {category} · Equipo {side}</p>
        <h3 className="text-sm font-bold text-tx1">{code}</h3>
        <p className="text-[10px] text-tx3">Escudo 1:1 · 5 titulares</p>
      </div>
      <span className="rounded-full bg-bg3 px-2 py-1 text-[9px] text-tx3">Pendiente</span>
    </article>
  );
}

export function GranTournamentView() {
  const [active, setActive] = useState<StageId>("j1");
  const current = stages.find((stage) => stage.id === active)!;

  return (
    <PageContainer>
      <Breadcrumbs items={[{ label: "Inicio", href: "/" }, { label: "Campeonato por Equipos" }]} />

      <header className="relative mb-6 overflow-hidden rounded-[24px] border border-[#8f1d24]/35 bg-[radial-gradient(ellipse_at_top_right,rgba(153,27,27,.24),transparent_52%),linear-gradient(135deg,#24171b,#171416_62%,#21171a)] p-5 sm:p-7">
        <div className="absolute -right-12 -top-16 h-52 w-52 rounded-full border border-[#c9363e]/10" />
        <div className="relative">
          <p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#e05252]">Sol de Dama · Torneo especial</p>
          <h1 className="mt-2 text-3xl font-black tracking-tight text-white sm:text-4xl">Campeonato <span className="text-[#ef4444]">por Equipos</span></h1>
          <p className="mt-3 max-w-xl text-[13px] leading-6 text-[#d8c5c5]">Ocho equipos, cuatro categorías y tres jornadas para definir a los campeones de cada categoría.</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <span className="rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-[11px] font-semibold text-white">8 equipos</span>
            <span className="rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-[11px] font-semibold text-white">4 categorías</span>
            <span className="rounded-lg border border-[#b52a32]/35 bg-[#7f171f]/20 px-3 py-2 text-[11px] font-semibold text-[#ff7777]">3 jornadas</span>
          </div>
        </div>
      </header>

      <nav aria-label="Jornadas del campeonato" className="mb-5 grid grid-cols-3 gap-2">
        {stages.map((stage, index) => {
          const selected = active === stage.id;
          return (
            <button key={stage.id} type="button" onClick={() => setActive(stage.id)} aria-pressed={selected}
              className={`rounded-xl border px-3 py-3 text-left transition-colors ${selected ? "border-[#b52a32]/65 bg-[#7f171f]/20 shadow-[inset_0_0_0_1px_rgba(153,27,27,.16)]" : "border-line bg-bg2 hover:border-[#9f252d]/45"}`}>
              <span className={`block text-[9px] font-bold uppercase tracking-[.12em] ${selected ? "text-[#e05252]" : "text-tx3"}`}>0{index + 1}</span>
              <span className="mt-1 block text-[12px] font-bold text-tx1 sm:text-sm">{stage.label}</span>
              <span className="mt-1 block text-[10px] font-semibold text-[#d04444]">{stage.time}</span>
            </button>
          );
        })}
      </nav>

      <section aria-live="polite">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#d04444]">{current.note}</p>
            <h2 className="mt-1 text-2xl font-extrabold text-tx1">{current.label}</h2>
          </div>
          <span className="rounded-lg border border-[#9f252d]/35 bg-[#7f171f]/15 px-3 py-2 text-sm font-black text-[#e05252]">{current.time}</span>
        </div>
        <div className="mb-4 rounded-xl border border-[#9f252d]/25 bg-[#7f171f]/[.07] px-3 py-3">
          <p className="text-[11px] leading-5 text-tx2">En esta jornada se disputan los cuatro enfrentamientos: 1A vs 1B, 2A vs 2B, 3A vs 3B y 4A vs 4B. Cada equipo presenta cinco jugadores.</p>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {categories.map((category) => <MatchCard key={category} category={category} stage={active} />)}
        </div>
      </section>

      <section className="mt-7">
        <div className="mb-3 flex items-end justify-between gap-3">
          <div><h2 className="text-lg font-bold text-tx1">Equipos participantes</h2><p className="mt-1 text-[11px] text-tx3">Dos equipos por categoría</p></div>
          <span className="text-[10px] font-semibold text-[#d04444]">8 equipos</span>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {teams.map((team) => <TeamCard key={team.code} {...team} />)}
        </div>
      </section>
    </PageContainer>
  );
}
