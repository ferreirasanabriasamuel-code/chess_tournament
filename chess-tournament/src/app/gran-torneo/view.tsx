"use client";

import { useState } from "react";
import Link from "next/link";
import { Breadcrumbs, PageContainer, PageTitle } from "@/components/ui";
import { ChampionCrown } from "@/components/ChampionCrown";

type StageId = "j1" | "j2" | "j3" | "final";
const stages: { id: StageId; eyebrow: string; title: string; detail: string; time: string }[] = [
  { id: "j1", eyebrow: "Primera jornada", title: "Ritmo relámpago", detail: "Partidas rápidas para abrir el campeonato.", time: "3 + 0" },
  { id: "j2", eyebrow: "Segunda jornada", title: "Ritmo rápido", detail: "Una prueba de precisión y consistencia.", time: "5 + 0" },
  { id: "j3", eyebrow: "Tercera jornada", title: "Ritmo clásico rápido", detail: "Última jornada clasificatoria: se definen los campeones de A y B.", time: "10 + 0" },
  { id: "final", eyebrow: "Cuarta etapa", title: "Gran Final Absoluta", detail: "El campeón de la categoría A se enfrenta al campeón de la categoría B.", time: "7 vs 7" },
];
const fixtures = {
  j1: [["A1","A4"],["A2","A3"],["B1","B4"],["B2","B3"]],
  j2: [["A1","A3"],["A4","A2"],["B1","B3"],["B4","B2"]],
  j3: [["A1","A2"],["A3","A4"],["B1","B2"],["B3","B4"]],
} as const;
const teamNames = ["A1","A2","A3","A4","B1","B2","B3","B4"];

function TeamCard({ code }: { code: string }) {
  return <div className="rounded-2xl border border-line bg-bg2/90 p-3 sm:p-4">
    <div className="flex items-center gap-3">
      <div className="flex h-[58px] w-[58px] shrink-0 items-center justify-center rounded-xl border border-dashed border-linest bg-bg3 text-tx3">
        <svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><path d="M12 3 20 6v6c0 4.5-3.4 7.7-8 9-4.6-1.3-8-4.5-8-9V6l8-3Z"/><path d="M9 12h6M12 9v6"/></svg>
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[10px] font-semibold uppercase tracking-[.16em] text-tx3">Equipo</p>
        <h3 className="text-lg font-bold text-tx1">{code}</h3>
        <p className="text-[11px] text-tx3">Logo pendiente · 5 titulares</p>
      </div>
      <span className="rounded-full border border-line bg-bg3 px-2 py-1 text-[10px] text-tx3">Por configurar</span>
    </div>
    <div className="mt-3 grid grid-cols-5 gap-1.5">
      {Array.from({length:5},(_,i)=><div key={i} className="rounded-lg bg-bg3 px-1 py-2 text-center"><span className="block text-[10px] font-semibold text-tx2">J{i+1}</span><span className="mt-0.5 block text-[9px] text-tx3">—</span></div>)}
    </div>
  </div>;
}

function MatchCard({ a, b, round }: { a: string; b: string; round: string }) {
  return <div className="rounded-xl border border-line bg-bg2 p-3 sm:p-4">
    <div className="mb-3 flex items-center justify-between gap-2">
      <span className="text-[10px] font-semibold uppercase tracking-[.12em] text-tx3">{round}</span>
      <span className="rounded-full bg-bg3 px-2 py-1 text-[10px] text-tx3">Pendiente</span>
    </div>
    <div className="flex items-center justify-between gap-2">
      <div className="flex min-w-0 flex-1 items-center gap-2"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-bg3 text-sm font-bold text-tx1">{a}</span><span className="truncate text-[12px] font-semibold text-tx1">Equipo {a}</span></div>
      <span className="text-[11px] font-bold text-tx3">VS</span>
      <div className="flex min-w-0 flex-1 items-center justify-end gap-2"><span className="truncate text-[12px] font-semibold text-tx1">Equipo {b}</span><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-bg3 text-sm font-bold text-tx1">{b}</span></div>
    </div>
    <div className="mt-3 flex items-center justify-between border-t border-line pt-3 text-[10px] text-tx3"><span>5 partidas individuales</span><span>Resultado por cargar</span></div>
  </div>;
}

function CategoryBlock({ category, stage }: { category: "A" | "B"; stage: "j1" | "j2" | "j3" }) {
  const pairs = fixtures[stage].filter(([a]) => a.startsWith(category));
  return <section className="mt-5">
    <div className="mb-3 flex items-center justify-between">
      <div><p className="text-[10px] font-semibold uppercase tracking-[.16em] text-tx3">División de equipos</p><h3 className="text-lg font-bold text-tx1">Categoría {category}</h3></div>
      <span className="rounded-lg border border-line bg-bg2 px-2.5 py-1.5 text-[10px] text-tx2">4 equipos</span>
    </div>
    <div className="grid gap-3 md:grid-cols-2">{pairs.map(([a,b])=><MatchCard key={a+b} a={a} b={b} round={stage.toUpperCase()}/>)}</div>
  </section>;
}

function FinalPanel() {
  return <div className="mt-6 space-y-5">
    <div className="relative overflow-hidden rounded-2xl border border-[#8f3446]/60 bg-[radial-gradient(ellipse_at_top,rgba(133,35,57,.25),transparent_65%),linear-gradient(145deg,#211719,#151313)] p-5 sm:p-7">
      <div className="absolute -right-8 -top-10 h-44 w-44 rounded-full border border-[#bd5267]/15" />
      <div className="relative text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#bd5267]/40 bg-[#8f3446]/15 text-[#d96b80]">
          <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M3 8h18l-2 12H5L3 8Z"/><path d="M7 8V4h10v4M8 12l2 2 4-4M2 5l3 3m17-3-3 3"/></svg>
        </div>
        <p className="mt-3 text-[10px] font-bold uppercase tracking-[.2em] text-[#d17b89]">El encuentro definitivo</p>
        <h2 className="mt-1 text-2xl font-extrabold text-tx1 sm:text-3xl">Gran Final Absoluta</h2>
        <p className="mx-auto mt-2 max-w-lg text-[12px] leading-5 text-tx2">Los campeones de las categorías A y B se enfrentan por el título del Campeonato por Equipos.</p>
        <div className="mx-auto mt-6 grid max-w-[560px] grid-cols-[1fr_auto_1fr] items-center gap-3">
          <div className="rounded-xl border border-line bg-black/20 p-3"><p className="text-[10px] uppercase tracking-wider text-tx3">Campeón</p><p className="mt-1 text-2xl font-black text-tx1">A</p><p className="text-[10px] text-tx3">Categoría A</p></div>
          <span className="text-xs font-bold text-[#d17b89]">VS</span>
          <div className="rounded-xl border border-line bg-black/20 p-3"><p className="text-[10px] uppercase tracking-wider text-tx3">Campeón</p><p className="mt-1 text-2xl font-black text-tx1">B</p><p className="text-[10px] text-tx3">Categoría B</p></div>
        </div>
        <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-[#b94a61]/40 bg-[#8f3446]/15 px-4 py-2 text-[11px] font-semibold text-[#e18a9b]">7 jugadores por equipo · 5 titulares + 2 jales</div>
      </div>
    </div>
    <section className="rounded-2xl border border-line bg-bg2 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-[10px] font-semibold uppercase tracking-[.15em] text-tx3">Última etapa</p><h3 className="text-lg font-bold text-tx1">Las siete partidas</h3></div><span className="rounded-full border border-[#b94a61]/35 bg-[#8f3446]/10 px-2.5 py-1 text-[10px] text-[#dc8293]">7 vs 7</span></div>
      <p className="mt-1 text-[11px] text-tx3">Los dos lugares adicionales se habilitan únicamente para la Gran Final.</p>
      <div className="mt-4 grid gap-2 sm:grid-cols-2">{Array.from({length:7},(_,i)=><div key={i} className="flex items-center justify-between rounded-lg border border-line bg-bg3 px-3 py-3"><div><p className="text-[11px] font-semibold text-tx1">Partida {i+1}</p><p className="text-[10px] text-tx3">{i<5?"Titular":"Jale · jugador adicional"}</p></div><span className="font-mono text-xs text-tx3">— : —</span></div>)}</div>
      <div className="mt-5 rounded-xl border border-[#a43e55]/35 bg-[#7e293d]/10 p-4 text-center">
        <p className="text-[10px] font-bold uppercase tracking-[.17em] text-[#d47b8d]">Distinción exclusiva</p>
        <h3 className="mt-1 flex items-center justify-center gap-2 text-lg font-bold text-tx1"><ChampionCrown tier="ruby" size={22}/>Corona Rubí Premium</h3>
        <p className="mt-1 text-[11px] text-tx2">Los siete integrantes del equipo ganador recibirán esta corona especial.</p><div className="mt-3 flex items-center justify-center gap-2">{Array.from({length:7},(_,i)=><ChampionCrown key={i} tier="ruby" size={19}/>)}</div>
      </div>
    </section>
  </div>;
}

export function GranTournamentView() {
  const [active, setActive] = useState<StageId>("j1");
  const current = stages.find((s)=>s.id===active)!;
  return <PageContainer>
    <Breadcrumbs items={[{label:"Inicio",href:"/"},{label:"Campeonato por Equipos"}]} />
    <div className="mb-5 overflow-hidden rounded-[24px] border border-[#8d7041]/30 bg-[radial-gradient(ellipse_at_top_right,rgba(145,111,54,.17),transparent_48%),linear-gradient(135deg,#202019,#151613_58%,#1c1717)] p-5 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl"><p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#c8a96a]">Sol de Dama · Competencia especial</p><h1 className="mt-2 text-3xl font-black tracking-tight text-tx1 sm:text-4xl">Campeonato <span className="text-[#d2b16d]">por Equipos</span></h1><p className="mt-3 max-w-xl text-[13px] leading-6 text-tx2">Ocho equipos, dos categorías y tres jornadas clasificatorias. Los campeones se encuentran en una Gran Final por el título absoluto.</p></div>
        <div className="rounded-xl border border-[#c5a15d]/25 bg-black/20 px-4 py-3 text-right"><p className="text-[10px] uppercase tracking-wider text-tx3">Formato</p><p className="mt-1 text-2xl font-black text-[#d2b16d]">8 <span className="text-sm font-medium text-tx2">equipos</span></p><p className="text-[10px] text-tx3">A · B · Gran Final</p></div>
      </div>
      <div className="mt-6 grid grid-cols-3 gap-2 border-t border-white/[.08] pt-4"><div><p className="text-xl font-bold text-tx1">2</p><p className="text-[10px] text-tx3">Categorías</p></div><div><p className="text-xl font-bold text-tx1">3</p><p className="text-[10px] text-tx3">Jornadas</p></div><div><p className="text-xl font-bold text-tx1">7 vs 7</p><p className="text-[10px] text-tx3">Gran Final</p></div></div>
    </div>

    <div className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
      {stages.map((stage,index)=><button key={stage.id} type="button" onClick={()=>setActive(stage.id)} aria-pressed={active===stage.id} className={`rounded-xl border px-3 py-3 text-left transition-colors ${active===stage.id ? stage.id==="final"?"border-[#a7475d]/60 bg-[#76283b]/20":"border-accent/40 bg-accentdim" : "border-line bg-bg2 hover:border-linest"}`}>
        <span className={`block text-[9px] font-bold uppercase tracking-[.13em] ${active===stage.id&&stage.id==="final"?"text-[#d78394]":"text-tx3"}`}>0{index+1} · {stage.eyebrow}</span>
        <span className="mt-1 block text-[13px] font-bold text-tx1">{stage.id==="final"?"Gran Final":stage.title}</span>
        <span className="mt-1 block text-[10px] text-tx3">{stage.time}</span>
      </button>)}
    </div>

    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div><p className="text-[10px] font-semibold uppercase tracking-[.15em] text-tx3">{current.eyebrow}</p><h2 className="text-2xl font-extrabold text-tx1">{current.title}</h2><p className="mt-1 text-[12px] text-tx2">{current.detail}</p></div>
      <span className={`rounded-lg px-3 py-2 text-sm font-bold ${active==="final"?"border border-[#a7475d]/40 bg-[#76283b]/15 text-[#df8b9c]":"border border-amber/25 bg-amber/10 text-[#d7b66e]"}`}>{current.time}</span>
    </div>

    {active==="final" ? <FinalPanel/> : <>
      <div className="rounded-xl border border-line bg-bg2/70 p-3 sm:p-4"><div className="flex items-center justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[.14em] text-tx3">Formato de la jornada</p><p className="mt-1 text-[12px] text-tx1">Todos contra todos dentro de cada categoría</p></div><span className="text-xl font-black text-[#d2b16d]">{current.time}</span></div><p className="mt-2 text-[10px] leading-5 text-tx3">Cada equipo disputa un enfrentamiento por jornada. Cada enfrentamiento se compone de cinco partidas individuales.</p></div>
      <CategoryBlock category="A" stage={active}/><CategoryBlock category="B" stage={active}/>
      <div className="mt-5 rounded-xl border border-line bg-bg2 p-4"><h3 className="text-[13px] font-bold text-tx1">Equipos participantes</h3><p className="mt-1 text-[11px] text-tx3">Cada tarjeta reserva un espacio cuadrado para el escudo y cinco lugares para los integrantes.</p><div className="mt-3 grid gap-3 sm:grid-cols-2">{teamNames.map(code=><TeamCard key={code} code={code}/>)}</div></div>
    </>}
nt";

import { useState } from "react";
import Link from "next/link";
import { Breadcrumbs, PageContainer, PageTitle } from "@/components/ui";
import { ChampionCrown } from "@/components/ChampionCrown";

type StageId = "j1" | "j2" | "j3" | "final";
const stages: { id: StageId; eyebrow: string; title: string; detail: string; time: string }[] = [
  { id: "j1", eyebrow: "Primera jornada", title: "Ritmo relámpago", detail: "Partidas rápidas para abrir el campeonato.", time: "3 + 0" },
  { id: "j2", eyebrow: "Segunda jornada", title: "Ritmo rápido", detail: "Una prueba de precisión y consistencia.", time: "5 + 0" },
  { id: "j3", eyebrow: "Tercera jornada", title: "Ritmo clásico rápido", detail: "Última jornada clasificatoria: se definen los campeones de A y B.", time: "10 + 0" },
  { id: "final", eyebrow: "Cuarta etapa", title: "Gran Final Absoluta", detail: "El campeón de la categoría A se enfrenta al campeón de la categoría B.", time: "7 vs 7" },
];
const fixtures = {
  j1: [["A1","A4"],["A2","A3"],["B1","B4"],["B2","B3"]],
  j2: [["A1","A3"],["A4","A2"],["B1","B3"],["B4","B2"]],
  j3: [["A1","A2"],["A3","A4"],["B1","B2"],["B3","B4"]],
} as const;
const teamNames = ["A1","A2","A3","A4","B1","B2","B3","B4"];

function TeamCard({ code }: { code: string }) {
  return <div className="rounded-2xl border border-line bg-bg2/90 p-3 sm:p-4">
    <div className="flex items-center gap-3">
      <div className="flex h-[58px] w-[58px] shrink-0 items-center justify-center rounded-xl border border-dashed border-linest bg-bg3 text-tx3">
        <svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><path d="M12 3 20 6v6c0 4.5-3.4 7.7-8 9-4.6-1.3-8-4.5-8-9V6l8-3Z"/><path d="M9 12h6M12 9v6"/></svg>
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[10px] font-semibold uppercase tracking-[.16em] text-tx3">Equipo</p>
        <h3 className="text-lg font-bold text-tx1">{code}</h3>
        <p className="text-[11px] text-tx3">Logo pendiente · 5 titulares</p>
      </div>
      <span className="rounded-full border border-line bg-bg3 px-2 py-1 text-[10px] text-tx3">Por configurar</span>
    </div>
    <div className="mt-3 grid grid-cols-5 gap-1.5">
      {Array.from({length:5},(_,i)=><div key={i} className="rounded-lg bg-bg3 px-1 py-2 text-center"><span className="block text-[10px] font-semibold text-tx2">J{i+1}</span><span className="mt-0.5 block text-[9px] text-tx3">—</span></div>)}
    </div>
  </div>;
}

function MatchCard({ a, b, round }: { a: string; b: string; round: string }) {
  return <div className="rounded-xl border border-line bg-bg2 p-3 sm:p-4">
    <div className="mb-3 flex items-center justify-between gap-2">
      <span className="text-[10px] font-semibold uppercase tracking-[.12em] text-tx3">{round}</span>
      <span className="rounded-full bg-bg3 px-2 py-1 text-[10px] text-tx3">Pendiente</span>
    </div>
    <div className="flex items-center justify-between gap-2">
      <div className="flex min-w-0 flex-1 items-center gap-2"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-bg3 text-sm font-bold text-tx1">{a}</span><span className="truncate text-[12px] font-semibold text-tx1">Equipo {a}</span></div>
      <span className="text-[11px] font-bold text-tx3">VS</span>
      <div className="flex min-w-0 flex-1 items-center justify-end gap-2"><span className="truncate text-[12px] font-semibold text-tx1">Equipo {b}</span><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-bg3 text-sm font-bold text-tx1">{b}</span></div>
    </div>
    <div className="mt-3 flex items-center justify-between border-t border-line pt-3 text-[10px] text-tx3"><span>5 partidas individuales</span><span>Resultado por cargar</span></div>
  </div>;
}

function CategoryBlock({ category, stage }: { category: "A" | "B"; stage: "j1" | "j2" | "j3" }) {
  const pairs = fixtures[stage].filter(([a]) => a.startsWith(category));
  return <section className="mt-5">
    <div className="mb-3 flex items-center justify-between">
      <div><p className="text-[10px] font-semibold uppercase tracking-[.16em] text-tx3">División de equipos</p><h3 className="text-lg font-bold text-tx1">Categoría {category}</h3></div>
      <span className="rounded-lg border border-line bg-bg2 px-2.5 py-1.5 text-[10px] text-tx2">4 equipos</span>
    </div>
    <div className="grid gap-3 md:grid-cols-2">{pairs.map(([a,b])=><MatchCard key={a+b} a={a} b={b} round={stage.toUpperCase()}/>)}</div>
  </section>;
}

function FinalPanel() {
  return <div className="mt-6 space-y-5">
    <div className="relative overflow-hidden rounded-2xl border border-[#8f3446]/60 bg-[radial-gradient(ellipse_at_top,rgba(133,35,57,.25),transparent_65%),linear-gradient(145deg,#211719,#151313)] p-5 sm:p-7">
      <div className="absolute -right-8 -top-10 h-44 w-44 rounded-full border border-[#bd5267]/15" />
      <div className="relative text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#bd5267]/40 bg-[#8f3446]/15 text-[#d96b80]">
          <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M3 8h18l-2 12H5L3 8Z"/><path d="M7 8V4h10v4M8 12l2 2 4-4M2 5l3 3m17-3-3 3"/></svg>
        </div>
        <p className="mt-3 text-[10px] font-bold uppercase tracking-[.2em] text-[#d17b89]">El encuentro definitivo</p>
        <h2 className="mt-1 text-2xl font-extrabold text-tx1 sm:text-3xl">Gran Final Absoluta</h2>
        <p className="mx-auto mt-2 max-w-lg text-[12px] leading-5 text-tx2">Los campeones de las categorías A y B se enfrentan por el título del Campeonato por Equipos.</p>
        <div className="mx-auto mt-6 grid max-w-[560px] grid-cols-[1fr_auto_1fr] items-center gap-3">
          <div className="rounded-xl border border-line bg-black/20 p-3"><p className="text-[10px] uppercase tracking-wider text-tx3">Campeón</p><p className="mt-1 text-2xl font-black text-tx1">A</p><p className="text-[10px] text-tx3">Categoría A</p></div>
          <span className="text-xs font-bold text-[#d17b89]">VS</span>
          <div className="rounded-xl border border-line bg-black/20 p-3"><p className="text-[10px] uppercase tracking-wider text-tx3">Campeón</p><p className="mt-1 text-2xl font-black text-tx1">B</p><p className="text-[10px] text-tx3">Categoría B</p></div>
        </div>
        <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-[#b94a61]/40 bg-[#8f3446]/15 px-4 py-2 text-[11px] font-semibold text-[#e18a9b]">7 jugadores por equipo · 5 titulares + 2 jales</div>
      </div>
    </div>
    <section className="rounded-2xl border border-line bg-bg2 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-[10px] font-semibold uppercase tracking-[.15em] text-tx3">Última etapa</p><h3 className="text-lg font-bold text-tx1">Las siete partidas</h3></div><span className="rounded-full border border-[#b94a61]/35 bg-[#8f3446]/10 px-2.5 py-1 text-[10px] text-[#dc8293]">7 vs 7</span></div>
      <p className="mt-1 text-[11px] text-tx3">Los dos lugares adicionales se habilitan únicamente para la Gran Final.</p>
      <div className="mt-4 grid gap-2 sm:grid-cols-2">{Array.from({length:7},(_,i)=><div key={i} className="flex items-center justify-between rounded-lg border border-line bg-bg3 px-3 py-3"><div><p className="text-[11px] font-semibold text-tx1">Partida {i+1}</p><p className="text-[10px] text-tx3">{i<5?"Titular":"Jale · jugador adicional"}</p></div><span className="font-mono text-xs text-tx3">— : —</span></div>)}</div>
      <div className="mt-5 rounded-xl border border-[#a43e55]/35 bg-[#7e293d]/10 p-4 text-center">
        <p className="text-[10px] font-bold uppercase tracking-[.17em] text-[#d47b8d]">Distinción exclusiva</p>
        <h3 className="mt-1 flex items-center justify-center gap-2 text-lg font-bold text-tx1"><ChampionCrown tier="ruby" size={22}/>Corona Rubí Premium</h3>
        <p className="mt-1 text-[11px] text-tx2">Los siete integrantes del equipo ganador recibirán esta corona especial.</p><div className="mt-3 flex items-center justify-center gap-2">{Array.from({length:7},(_,i)=><ChampionCrown key={i} tier="ruby" size={19}/>)}</div>
      </div>
    </section>
  </div>;
}

export function GranTournamentView() {
  const [active, setActive] = useState<StageId>("j1");
  const current = stages.find((s)=>s.id===active)!;
  return <PageContainer>
    <Breadcrumbs items={[{label:"Inicio",href:"/"},{label:"Campeonato por Equipos"}]} />
    <div className="mb-5 overflow-hidden rounded-[24px] border border-[#8d7041]/30 bg-[radial-gradient(ellipse_at_top_right,rgba(145,111,54,.17),transparent_48%),linear-gradient(135deg,#202019,#151613_58%,#1c1717)] p-5 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl"><p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#c8a96a]">Sol de Dama · Competencia especial</p><h1 className="mt-2 text-3xl font-black tracking-tight text-tx1 sm:text-4xl">Campeonato <span className="text-[#d2b16d]">por Equipos</span></h1><p className="mt-3 max-w-xl text-[13px] leading-6 text-tx2">Ocho equipos, dos categorías y tres jornadas clasificatorias. Los campeones se encuentran en una Gran Final por el título absoluto.</p></div>
        <div className="rounded-xl border border-[#c5a15d]/25 bg-black/20 px-4 py-3 text-right"><p className="text-[10px] uppercase tracking-wider text-tx3">Formato</p><p className="mt-1 text-2xl font-black text-[#d2b16d]">8 <span className="text-sm font-medium text-tx2">equipos</span></p><p className="text-[10px] text-tx3">A · B · Gran Final</p></div>
      </div>
      <div className="mt-6 grid grid-cols-3 gap-2 border-t border-white/[.08] pt-4"><div><p className="text-xl font-bold text-tx1">2</p><p className="text-[10px] text-tx3">Categorías</p></div><div><p className="text-xl font-bold text-tx1">3</p><p className="text-[10px] text-tx3">Jornadas</p></div><div><p className="text-xl font-bold text-tx1">7 vs 7</p><p className="text-[10px] text-tx3">Gran Final</p></div></div>
    </div>

    <div className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
      {stages.map((stage,index)=><button key={stage.id} type="button" onClick={()=>setActive(stage.id)} aria-pressed={active===stage.id} className={`rounded-xl border px-3 py-3 text-left transition-colors ${active===stage.id ? stage.id==="final"?"border-[#a7475d]/60 bg-[#76283b]/20":"border-accent/40 bg-accentdim" : "border-line bg-bg2 hover:border-linest"}`}>
        <span className={`block text-[9px] font-bold uppercase tracking-[.13em] ${active===stage.id&&stage.id==="final"?"text-[#d78394]":"text-tx3"}`}>0{index+1} · {stage.eyebrow}</span>
        <span className="mt-1 block text-[13px] font-bold text-tx1">{stage.id==="final"?"Gran Final":stage.title}</span>
        <span className="mt-1 block text-[10px] text-tx3">{stage.time}</span>
      </button>)}
    </div>

    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div><p className="text-[10px] font-semibold uppercase tracking-[.15em] text-tx3">{current.eyebrow}</p><h2 className="text-2xl font-extrabold text-tx1">{current.title}</h2><p className="mt-1 text-[12px] text-tx2">{current.detail}</p></div>
      <span className={`rounded-lg px-3 py-2 text-sm font-bold ${active==="final"?"border border-[#a7475d]/40 bg-[#76283b]/15 text-[#df8b9c]":"border border-amber/25 bg-amber/10 text-[#d7b66e]"}`}>{current.time}</span>
    </div>

    {active==="final" ? <FinalPanel/> : <>
      <div className="rounded-xl border border-line bg-bg2/70 p-3 sm:p-4"><div className="flex items-center justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[.14em] text-tx3">Formato de la jornada</p><p className="mt-1 text-[12px] text-tx1">Todos contra todos dentro de cada categoría</p></div><span className="text-xl font-black text-[#d2b16d]">{current.time}</span></div><p className="mt-2 text-[10px] leading-5 text-tx3">Cada equipo disputa un enfrentamiento por jornada. Cada enfrentamiento se compone de cinco partidas individuales.</p></div>
      <CategoryBlock category="A" stage={active}/><CategoryBlock category="B" stage={active}/>
      <div className="mt-5 rounded-xl border border-line bg-bg2 p-4"><h3 className="text-[13px] font-bold text-tx1">Equipos participantes</h3><p className="mt-1 text-[11px] text-tx3">Cada tarjeta reserva un espacio cuadrado para el escudo y cinco lugares para los integrantes.</p><div className="mt-3 grid gap-3 sm:grid-cols-2">{teamNames.map(code=><TeamCard key={code} code={code}/>)}</div></div>
    </>}
    <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-bg2 px-4 py-3"><div><p className="text-[12px] font-semibold text-tx1">Panel de administración</p><p className="text-[10px] text-tx3">Gestión de equipos, escudos y registro de partidas.</p></div><Link href="/admin/gran-torneo" className="rounded-lg border border-line bg-bg3 px-3 py-2 text-[11px] font-semibold text-tx1 hover:border-accent/40">Administrar campeonato →</Link></div>
  </PageContainer>;
}
