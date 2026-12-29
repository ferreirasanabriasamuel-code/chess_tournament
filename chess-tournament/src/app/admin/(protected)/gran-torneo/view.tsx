"use client";

import Link from "next/link";

const stages = [
  { title: "Jornada 1", time: "3 + 0", description: "Registrar los cuatro enfrentamientos de la primera jornada." },
  { title: "Jornada 2", time: "5 + 0", description: "Registrar los cuatro enfrentamientos de la segunda jornada." },
  { title: "Jornada 3", time: "10 + 0", description: "Registrar los cuatro enfrentamientos de la última jornada." },
];

const categories = [
  { number: 1, a: "1A", b: "1B" },
  { number: 2, a: "2A", b: "2B" },
  { number: 3, a: "3A", b: "3B" },
  { number: 4, a: "4A", b: "4B" },
];

export function GranTournamentAdminView() {
  return (
    <main className="mx-auto w-full max-w-[1000px] px-4 py-8 lg:px-6">
      <div className="mb-6">
        <Link href="/gran-torneo" className="text-[11px] font-semibold text-[#df8294] hover:underline">← Ver página pública</Link>
        <p className="mt-3 text-[10px] font-bold uppercase tracking-[.16em] text-[#df8294]">Administración · Competencia especial</p>
        <h1 className="mt-1 text-2xl font-extrabold text-tx1">Campeonato por Equipos</h1>
        <p className="mt-2 max-w-2xl text-[13px] leading-6 text-tx2">Organiza los ocho equipos y carga los resultados de las tres jornadas clasificatorias.</p>
      </div>

      <section className="mb-6 rounded-2xl border border-[#a83b50]/35 bg-[linear-gradient(120deg,rgba(143,41,63,.16),rgba(143,41,63,.035))] p-4">
        <div className="grid grid-cols-3 gap-3 text-center">
          <div><p className="text-2xl font-black text-tx1">8</p><p className="text-[10px] text-tx3">Equipos</p></div>
          <div><p className="text-2xl font-black text-tx1">4</p><p className="text-[10px] text-tx3">Categorías</p></div>
          <div><p className="text-2xl font-black text-[#df8294]">3</p><p className="text-[10px] text-tx3">Jornadas</p></div>
        </div>
      </section>

      <section className="mb-7">
        <div className="mb-3"><h2 className="text-lg font-bold text-tx1">Equipos</h2><p className="mt-1 text-[11px] text-tx3">Cada equipo tendrá un escudo y cinco jugadores titulares.</p></div>
        <div className="grid gap-2 sm:grid-cols-2">
          {categories.map((category) => (
            <article key={category.number} className="rounded-xl border border-line bg-bg2 p-3">
              <p className="mb-2 text-[10px] font-bold uppercase tracking-[.14em] text-[#df8294]">Categoría {category.number}</p>
              <div className="grid grid-cols-2 gap-2">
                {[category.a, category.b].map((team) => (
                  <div key={team} className="rounded-lg bg-bg3 px-3 py-3">
                    <p className="text-sm font-bold text-tx1">{team}</p>
                    <p className="mt-1 text-[10px] text-tx3">Logo + 5 titulares</p>
                  </div>
                ))}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section>
        <div className="mb-3"><h2 className="text-lg font-bold text-tx1">Jornadas</h2><p className="mt-1 text-[11px] text-tx3">Cuatro enfrentamientos por jornada; cinco partidas por enfrentamiento.</p></div>
        <div className="grid gap-3 sm:grid-cols-3">
          {stages.map((stage, index) => (
            <article key={stage.title} className="rounded-xl border border-[#a83b50]/30 bg-bg2 p-4">
              <span className="text-[10px] font-bold uppercase tracking-[.14em] text-[#df8294]">0{index + 1}</span>
              <h3 className="mt-1 text-base font-bold text-tx1">{stage.title}</h3>
              <p className="mt-1 text-lg font-black text-[#df8294]">{stage.time}</p>
              <p className="mt-2 text-[11px] leading-5 text-tx2">{stage.description}</p>
              <div className="mt-3 space-y-1.5 border-t border-line pt-3">
                {categories.map((category) => <div key={category.number} className="flex items-center justify-between rounded-md bg-bg3 px-2.5 py-2 text-[10px]"><span className="font-semibold text-tx1">Cat. {category.number}</span><span className="text-tx3">{category.a} vs {category.b}</span></div>)}
              </div>
            </article>
          ))}
        </div>
      </section>

      <div className="mt-6 rounded-xl border border-line bg-bg2 px-4 py-3">
        <p className="text-[11px] font-semibold text-tx1">Registro de resultados</p>
        <p className="mt-1 text-[11px] leading-5 text-tx3">La interfaz ya refleja el formato definitivo de las jornadas. La carga y persistencia de equipos, alineaciones y resultados requiere conectar las tablas y permisos correspondientes en Supabase; no se muestran controles ficticios que puedan aparentar guardar datos.</p>
      </div>
    </main>
  );
}
