"use client";

// Categorías: las 8 divisiones con contadores reales y último campeón.

import { Breadcrumbs, CardLink, ConfigNotice, EmptyState, Notice, PageContainer, PageTitle } from "@/components/ui";
import { getCategoriesOverview } from "@/lib/db";
import { useAsyncData } from "@/lib/use-async";

export function CategoriasView() {
  const state = useAsyncData(() => getCategoriesOverview(), []);
  return (
    <PageContainer>
      <Breadcrumbs items={[{ label: "Inicio", href: "/" }, { label: "Categorías" }]} />
      <PageTitle title="Torneos por categoría" subtitle="La Categoría 1 es el nivel más alto; la 4, principiante." />
      {state.phase === "no-config" ? <ConfigNotice />
      : state.phase === "error" ? <Notice kind="error">No se pudieron cargar las categorías: {state.message}</Notice>
      : state.phase === "loading" ? null
      : state.data.length === 0 ? <EmptyState title="Aún no hay divisiones registradas" />
      : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {state.data.map(({ division: d, tournamentCount, gameCount, lastChampion }) => (
            <CardLink key={d.code} href={`/categorias/ver?code=${d.code}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 text-[15px] font-semibold text-tx1">
                    <span className="rounded-md border border-linest bg-bg3 px-1.5 py-0.5 font-mono text-[12px] text-tx2">{d.shortName}</span>
                    {d.name}
                  </p>
                  {d.description ? <p className="mt-1.5 text-[13px] leading-5 text-tx2">{d.description}</p> : null}
                  <div className="mt-3 flex items-center gap-4">
                    <span className="text-[12px] text-tx3"><span className="font-mono text-tx2">{tournamentCount}</span> torneos</span>
                    <span className="text-[12px] text-tx3"><span className="font-mono text-tx2">{gameCount}</span> partidas</span>
                    {lastChampion ? <span className="flex min-w-0 items-center gap-1 text-[12px] text-tx3">Último campeón: <span className="flex min-w-0 items-center gap-1 text-tx2"><span className="truncate">{lastChampion.champion}</span><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#D9A521" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-label="Campeón" role="img"><path d="m12 5.75l-3.614 6L3 8.25l1.5 10h15l1.5-10l-5.386 3.5Z" /></svg></span></span> : null}
                  </div>
                </div>
                {d.divisionLetter === "A" && d.categoryNumber === 1 ? <span className="shrink-0 text-[10.5px] font-semibold uppercase tracking-wide text-amber">Élite</span> : null}
              </div>
            </CardLink>
          ))}
        </div>
      )}
    </PageContainer>
  );
}
