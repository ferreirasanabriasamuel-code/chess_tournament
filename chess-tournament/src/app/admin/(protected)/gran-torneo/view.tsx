"use client";

import { useState } from "react";
import Link from "next/link";

const stages = [
  { id: "j1", title: "Jornada 1", time: "3+0" },
  { id: "j2", title: "Jornada 2", time: "5+0" },
  { id: "j3", title: "Jornada 3", time: "10+0" },
] as const;

const categories = [1, 2, 3, 4] as const;

function TeamLogoSlot({ code }: { code: string }) {
  return (
    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border border-dashed border-[#9f252d]/55 bg-[#8f1d24]/10 text-[9px] font-semibold text-[#c94a50]" aria-label={`Espacio para el escudo cuadrado de ${code}`}>
      LOGO
    </div>
  );
}

export function GranTournamentAdminView() {
  const [active, setActive] = useState<(typeof stages)[number]["id"]>("j1");
  const stage = stages.find((item) => item.id === active)!;

  return (
    <main className="mx-auto w-full max-w-[1100px] px-4 py-8 lg:px-6">
      <header className="mb-6">
        <Link href="/gran-torneo" className="text-[11px] font-semibold text-[#d34a4f] hover:underline">← Ver página pública</Link>
        <p className="mt-3 text-[10px] font-bold uppercase tracking-[.16em] text-[#c94449]">Administración · Competencia especial</p>
        <h1 className="mt-1 text-2xl font-extrabold text-tx1">Campeonato por Equipos</h1>
        <p className="mt-2 max-w-2xl text-[13px] leading-6 text-tx2">Equipos, partidas y puntuaciones de las tres jornadas clasificatorias.</p>
      </header>

      <section className="mb-7 rounded-2xl border border-[#8f1d24]/45 bg-[linear-gradient(120deg,rgba(143,29,36,.19),rgba(75,18,23,.06))] p-4">
        <div className="grid grid-cols-3 gap-3 text-center">
          <div><p className="text-2xl font-black text-tx1">8</p><p className="text-[10px] text-tx3">Equipos</p></div>
          <div><p className="text-2xl font-black text-tx1">4</p><p className="text-[10px] text-tx3">Categorías</p></div>
          <div><p className="text-2xl font-black text-[#d34a4f]">3</p><p className="text-[10px] text-tx3">Jornadas</p></div>
        </div>
      </section>

      <section className="mb-8">
        <div className="mb-3"><h2 className="text-lg font-bold text-tx1">Equipos participantes</h2><p className="mt-1 text-[11px] text-tx3">Cada equipo tendrá un escudo cuadrado (1:1) y cinco titulares.</p></div>
        <div className="grid gap-3 sm:grid-cols-2">
          {categories.map((category) => (
            <article key={category} className="rounded-xl border border-line bg-bg2 p-3">
              <p className="mb-2 text-[10px] font-bold uppercase tracking-[.14em] text-[#c94449]">Categoría {category}</p>
              <div className="grid grid-cols-2 gap-2">
                {[`${category}A`, `${category}B`].map((team) => (
                  <div key={team} className="flex min-w-0 items-center gap-2 rounded-lg bg-bg3 p-2">
                    <TeamLogoSlot code={team} />
                    <div className="min-w-0"><p className="text-sm font-bold text-tx1">Equipo {team}</p><p className="mt-1 text-[10px] text-tx3">5 titulares</p></div>
                  </div>
                ))}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="mb-8">
        <div className="mb-3"><h2 className="text-lg font-bold text-tx1">Jornadas y partidas</h2><p className="mt-1 text-[11px] text-tx3">Selecciona una jornada para consultar sus cuatro enfrentamientos y las cinco partidas de cada uno.</p></div>
        <div className="mb-4 grid grid-cols-3 gap-2">
          {stages.map((item, index) => {
            const selected = active === item.id;
            return <button key={item.id} type="button" onClick={() => setActive(item.id)} aria-pressed={selected} className={`rounded-xl border px-3 py-3 text-left transition-colors ${selected ? "border-[#a52a32] bg-[#8f1d24]/20" : "border-line bg-bg2 hover:border-[#a52a32]/50"}`}>
              <span className={`block text-[9px] font-bold uppercase tracking-wider ${selected ? "text-[#e05a5e]" : "text-tx3"}`}>0{index + 1}</span>
              <span className="mt-1 block text-sm font-bold text-tx1">{item.title}</span>
              <span className="mt-1 block text-[11px] font-semibold text-[#d34a4f]">{item.time}</span>
            </button>;
          })}
        </div>
        <div className="mb-3 flex items-center justify-between rounded-xl border border-[#8f1d24]/35 bg-[#8f1d24]/10 px-3 py-3">
          <div><p className="text-sm font-bold text-tx1">{stage.title}</p><p className="text-[10px] text-tx3">Cuatro enfrentamientos · cinco tableros por enfrentamiento</p></div>
          <span className="rounded-md bg-[#8f1d24]/20 px-3 py-1.5 text-sm font-black text-[#e05a5e]">{stage.time}</span>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {categories.map((category) => (
            <article key={category} className="overflow-hidden rounded-xl border border-line bg-bg2">
              <div className="flex items-center justify-between border-b border-line px-3 py-3"><div><p className="text-[9px] font-bold uppercase tracking-wider text-[#c94449]">Categoría {category}</p><h3 className="text-sm font-bold text-tx1">{category}A vs {category}B</h3></div><span className="rounded-full bg-bg3 px-2 py-1 text-[9px] text-tx3">5 partidas</span></div>
              <div className="divide-y divide-line">
                {[1, 2, 3, 4, 5].map((board) => <div key={board} className="grid grid-cols-[42px_1fr_54px_1fr] items-center gap-1 px-3 py-2 text-[10px]"><span className="text-tx3">Mesa {board}</span><span className="truncate text-tx2">Jugador {board} · {category}A</span><span className="rounded bg-bg3 px-1.5 py-1 text-center font-bold text-tx3">—</span><span className="truncate text-right text-tx2">Jugador {board} · {category}B</span></div>)}
              </div>
              <p className="border-t border-line px-3 py-2 text-[10px] text-tx3">Partidas y resultados aparecerán aquí al registrarlos.</p>
            </article>
          ))}
        </div>
      </section>

      <section className="mb-7">
        <div className="mb-3"><h2 className="text-lg font-bold text-tx1">Tabla de puntos</h2><p className="mt-1 text-[11px] text-tx3">Puntuación acumulada de cada equipo en las tres jornadas.</p></div>
        <div className="overflow-x-auto rounded-xl border border-line bg-bg2">
          <table className="w-full min-w-[520px] text-left text-[11px]">
            <thead className="bg-bg3 text-tx3"><tr><th className="px-3 py-3 font-semibold">Categoría / equipo</th><th className="px-2 py-3 text-center font-semibold">J1</th><th className="px-2 py-3 text-center font-semibold">J2</th><th className="px-2 py-3 text-center font-semibold">J3</th><th className="px-3 py-3 text-right font-semibold">Total</th></tr></thead>
            <tbody className="divide-y divide-line">{categories.flatMap((category) => [`${category}A`, `${category}B`].map((team) => <tr key={team}><td className="px-3 py-3 font-semibold text-tx1">Cat. {category} · {team}</td><td className="px-2 py-3 text-center text-tx3">—</td><td className="px-2 py-3 text-center text-tx3">—</td><td className="px-2 py-3 text-center text-tx3">—</td><td className="px-3 py-3 text-right font-bold text-[#d34a4f]">—</td></tr>))}</tbody>
          </table>
        </div>
        <p className="mt-2 text-[10px] text-tx3">Los valores se completarán automáticamente cuando el registro de partidas esté conectado.</p>
      </section>

      <div className="rounded-xl border border-[#8f1d24]/30 bg-[#8f1d24]/[.07] px-4 py-3">
        <p className="text-[11px] font-semibold text-tx1">Estado de la gestión</p>
        <p className="mt-1 text-[11px] leading-5 text-tx3">Esta vista reserva el espacio para partidas, resultados y tablas de puntuación. La persistencia y el cálculo automático aún deben conectarse a Supabase; los guiones indican datos todavía no registrados.</p>
      </div>
    </main>
  );
}
