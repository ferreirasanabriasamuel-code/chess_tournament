"use client";

import Link from "next/link";

const sections = [
  { title: "Equipos y escudos", detail: "Ocho equipos, nombre, logo y cinco titulares por equipo.", status: "Estructura preparada" },
  { title: "Jornadas 1, 2 y 3", detail: "Enfrentamientos de A y B; cinco partidas individuales por cruce.", status: "Estructura preparada" },
  { title: "Clasificaciones", detail: "Resultados acumulados y determinación de los campeones A y B.", status: "Pendiente de conexión" },
  { title: "Gran Final", detail: "Dos campeones, siete jugadores por equipo y siete partidas.", status: "Estructura preparada" },
];

export function GranTournamentAdminView() {
  return <main className="mx-auto w-full max-w-[1000px] px-4 py-8 lg:px-6">
    <div className="mb-6"><Link href="/gran-torneo" className="text-[11px] font-semibold text-accenthi hover:underline">← Ver página pública</Link><p className="mt-3 text-[10px] font-bold uppercase tracking-[.16em] text-[#c8a96a]">Panel de administración</p><h1 className="mt-1 text-2xl font-extrabold text-tx1">Campeonato por Equipos</h1><p className="mt-2 max-w-2xl text-[13px] leading-6 text-tx2">La nueva estructura reemplaza el antiguo cuadro del Gran Torneo. Se conserva la información histórica anterior; este panel prepara la gestión del nuevo formato.</p></div>
    <div className="grid gap-3 sm:grid-cols-2">{sections.map((section,i)=><section key={section.title} className="rounded-xl border border-line bg-bg2 p-4"><div className="flex items-start justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[.13em] text-tx3">0{i+1}</p><h2 className="mt-1 text-[15px] font-bold text-tx1">{section.title}</h2></div><span className="rounded-full border border-line bg-bg3 px-2 py-1 text-[9px] text-tx3">{section.status}</span></div><p className="mt-2 text-[12px] leading-5 text-tx2">{section.detail}</p></section>)}</div>
    <section className="mt-5 rounded-xl border border-[#8d7041]/25 bg-[#8d7041]/[.06] p-4"><h2 className="text-[13px] font-bold text-tx1">Siguiente conexión funcional</h2><p className="mt-1 text-[12px] leading-5 text-tx2">Esta primera entrega establece la navegación y el diseño público. Antes de habilitar formularios de carga, hay que incorporar las tablas y permisos de Supabase para guardar equipos, logos, alineaciones y resultados sin afectar las partidas ni los torneos existentes.</p></section>
  </main>;
}
