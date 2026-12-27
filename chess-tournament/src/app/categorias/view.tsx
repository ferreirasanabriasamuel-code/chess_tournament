"use client";

// Categorías: las 8 divisiones con contadores reales y último campeón.

import { Breadcrumbs, CardLink, ConfigNotice, EmptyState, Notice, PageContainer, PageTitle } from "@/components/ui";
import { getCategoriesOverview, getRecentChampions, getRecentSilverChampions } from "@/lib/db";
import { useAsyncData } from "@/lib/use-async";
import { ChampionCrown } from "@/components/ChampionCrown";

export function CategoriasView() {
  const state = useAsyncData(() => Promise.all([getCategoriesOverview(), getRecentChampions(100), getRecentSilverChampions(4)]), []);
  return (
    <PageContainer>
      <Breadcrumbs items={[{ label: "Inicio", href: "/" }, { label: "Categorías" }]} />
      <PageTitle title="Torneos por categoría" subtitle="La Categoría 1 es el nivel más alto; la 4, principiante." />
      {state.phase === "no-config" ? <ConfigNotice />
      : state.phase === "error" ? <Notice kind="error">No se pudieron cargar las categorías: {state.message}</Notice>
      : state.phase === "loading" ? null
      : state.data[0].length === 0 ? <EmptyState title="Aún no hay divisiones registradas" />
      : (
        <>
        <section className="mb-8">
          <div className="mb-4 flex items-end justify-between gap-3">
            <div>
              <h2 className="text-[18px] font-bold text-tx1">Campeones entre categorías</h2>
              <p className="mt-1 text-[12px] text-tx3">Ganadores de los duelos decisivos que clasifican al Gran Torneo.</p>
            </div>
            <span className="shrink-0 rounded-full border border-[#AEB9C5]/30 bg-[#AEB9C5]/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#C8D0D9]">Plata</span>
          </div>
          {state.data[2].length === 0 ? (
            <div className="rounded-xl border border-linest bg-bg2 px-4 py-3"><p className="text-[13px] text-tx3">Todavía no hay campeones entre categorías. Aparecerán al registrar los duelos decisivos.</p></div>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {state.data[2].map((champion) => (
                <div key={champion.id} style={{ background: "linear-gradient(270deg, rgba(191,200,210,0.30) 0%, rgba(191,200,210,0.15) 48%, rgba(191,200,210,0.025) 100%)" }} className="flex items-center justify-between gap-3 rounded-xl border border-[#AEB9C5]/30 px-4 py-3">
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 truncate text-[13px] font-semibold text-tx1">{champion.champion}<ChampionCrown tier="silver" size={20}/></p>
                    <p className="mt-0.5 truncate text-[11.5px] text-tx3">{champion.matchup} · Clasificado al Gran Torneo</p>
                  </div>
                  <span className="shrink-0 text-[11px] font-semibold text-[#C8D0D9]">Plata</span>
                </div>
              ))}
            </div>
          )}
        </section>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {state.data[0].map(({ division: d, tournamentCount, gameCount, lastChampion }) => (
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
                    {lastChampion ? <span className="flex min-w-0 items-center gap-1 text-[12px] text-tx3">Último campeón: <span className="flex min-w-0 items-center gap-1 text-tx2"><span className="truncate">{lastChampion.champion}</span><ChampionCrown tier="bronze" size={12} /></span></span> : null}
                  </div>
                </div>
                {d.divisionLetter === "A" && d.categoryNumber === 1 ? <span className="shrink-0 text-[10.5px] font-semibold uppercase tracking-wide text-amber">Élite</span> : null}
              </div>
            </CardLink>
          ))}
        </div>

        <section className="mt-8">
          <div className="mb-4 flex items-end justify-between gap-3">
            <div>
              <h2 className="text-[18px] font-bold text-tx1">Campeones de cada categoría</h2>
              <p className="mt-1 text-[12px] text-tx3">Los ganadores de los torneos de cada división.</p>
            </div>
            <span className="shrink-0 rounded-full border border-[#B9784D]/30 bg-[#B9784D]/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#D39A72]">Bronce</span>
          </div>
          {state.data[1].length === 0 ? (
            <div className="rounded-xl border border-linest bg-bg2 px-4 py-3"><p className="text-[13px] text-tx3">Todavía no hay campeones registrados.</p></div>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {state.data[1].map((champion) => (
                <div key={champion.id} style={{ background: "linear-gradient(270deg, rgba(185,120,77,0.28) 0%, rgba(185,120,77,0.14) 48%, rgba(185,120,77,0.025) 100%)" }} className="flex items-center justify-between gap-3 rounded-xl border border-[#B9784D]/25 px-4 py-3">
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 truncate text-[13px] font-semibold text-tx1">{champion.champion}<ChampionCrown tier="bronze" size={19}/></p>
                    <p className="mt-0.5 truncate text-[11.5px] text-tx3">{champion.name}</p>
                  </div>
                  <span className="shrink-0 text-[11px] text-tx3">{champion.division?.shortName ?? "—"}</span>
                </div>
              ))}
            </div>
          )}
        </section>


        </>
      )}
    </PageContainer>
  );
}
