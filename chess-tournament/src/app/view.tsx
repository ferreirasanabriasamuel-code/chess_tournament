"use client";

// Portada: estadísticas reales de la base, últimas partidas, contadores de los
// cuatro duelos entre divisiones y campeones recientes. Todo se pide a Supabase
// con la clave anon (RLS de lectura pública).

import Link from "next/link";
import {
  Card, CompactLink, ConfigNotice, EmptyState, Notice,
  PageContainer, PortalCard,
} from "@/components/ui";
import { formatDate, resultShort } from "@/lib/format";
import { getHomeStats, getMatchupsOverview, getRecentChampions, getRecentGames } from "@/lib/db";
import { useAsyncData } from "@/lib/use-async";

const icon = { size: 22, attrs: { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true } };
const smallIcon = { size: 16, attrs: { ...icon.attrs } };

const TrophyIcon = () => (<svg width={icon.size} height={icon.size} {...icon.attrs}><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z" /><path d="M7 6H4a2 2 0 0 0 2 4h1M17 6h3a2 2 0 0 1-2 4h-1" /></svg>);
const SwordsIcon = () => (<svg width={icon.size} height={icon.size} {...icon.attrs}><path d="M4 4l7 7M4 4v3M4 4h3M20 4l-7 7M20 4v3M20 4h-3" /><path d="M11 11l-4 4 2 2 4-4M13 11l4 4-2 2-4-4" /><path d="M6 18l-2 2M18 18l2 2" /></svg>);
const GamesIcon = () => (<svg width={smallIcon.size} height={smallIcon.size} {...smallIcon.attrs}><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M3 9h18M3 15h18M9 3v18M15 3v18" strokeWidth="1.2" /></svg>);
const SparkleIcon = () => (<svg width={smallIcon.size} height={smallIcon.size} {...smallIcon.attrs}><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" /></svg>);
const AlertIcon = () => (<svg width={smallIcon.size} height={smallIcon.size} {...smallIcon.attrs}><path d="M12 4 2.5 20h19L12 4Z" /><path d="M12 10v4M12 17.5v.5" /></svg>);
const KnightIcon = () => (<svg width={smallIcon.size} height={smallIcon.size} {...smallIcon.attrs}><path d="M5 20a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v1a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1z" /><path d="M16.5 18c1-2 2.5-5 2.5-9a7 7 0 0 0-7-7H6.635a1 1 0 0 0-.768 1.64L7 5l-2.32 5.802a2 2 0 0 0 .95 2.526l2.87 1.456" /><path d="m15 5 1.425-1.425" /><path d="m17 8 1.53-1.53" /><path d="M9.713 12.185 7 18" /></svg>);

function HomeStat({ value, label }: { value: number | string; label: string }) {
  return (
    <div className="flex items-baseline gap-2">
      <span className="font-mono text-[16px] font-semibold leading-6 text-tx2">{value}</span>
      <span className="text-[11px] uppercase tracking-[0.06em] text-tx3">{label}</span>
    </div>
  );
}

export function HomeView() {
  const state = useAsyncData(
    () => Promise.all([getHomeStats(), getRecentGames(6), getMatchupsOverview(), getRecentChampions(5)]),
    []
  );

  if (state.phase === "no-config") return <PageContainer><ConfigNotice /></PageContainer>;
  if (state.phase === "error") return <PageContainer><Notice kind="error">No se pudieron cargar los datos: {state.message}</Notice></PageContainer>;
  if (state.phase === "loading") {
    return (
      <PageContainer>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="h-[200px] animate-pulse rounded-2xl border border-line bg-bg2/60 md:h-[240px]" />
          <div className="h-[200px] animate-pulse rounded-2xl border border-line bg-bg2/60 md:h-[240px]" />
        </div>
      </PageContainer>
    );
  }

  const [stats, recent, matchups, champions] = state.data;
  return (
    <PageContainer>
      <header className="mb-6">
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-accent">Chess Tournament</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-tx1">Centro de competición</h1>
        <p className="mt-1 text-sm text-tx2">Accede a los torneos, consulta partidas y descubre los momentos destacados.</p>
      </header>
      <section aria-label="Secciones principales" className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <PortalCard href="/categorias" icon={<TrophyIcon />} title="Torneos" description="Categorías, divisiones, campeones e historial de competencias." />
        <PortalCard href="/gran-torneo" icon={<TrophyIcon />} title="Gran Torneo" description="La eliminatoria final entre los ocho representantes de las divisiones." />
        <PortalCard href="/partidas" icon={<GamesIcon />} title="Partidas" description="Explora encuentros, reproduce partidas y consulta sus análisis." />
      </section>
      <section aria-label="Accesos rápidos" className="mt-6">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-[13px] font-semibold text-tx1">Accesos rápidos</h2>
          <span className="text-[11px] text-tx3">Explora por categoría</span>
        </div>
        <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          <CompactLink href="/enfrentamientos" icon={<SwordsIcon />} label="Enfrentamientos" />
          <CompactLink href="/jugadas/brillantes" icon={<SparkleIcon />} label="Jugadas brillantes" />
          <CompactLink href="/jugadas/errores" icon={<AlertIcon />} label="Errores" />
          <CompactLink href="/jugadas/aperturas" icon={<KnightIcon />} label="Aperturas" />
        </div>
      </section>
      <div className="mt-4 flex flex-wrap items-center gap-x-7 gap-y-2 rounded-[10px] border border-line bg-bg2/60 ct-glass px-4 py-3">
        <HomeStat value={stats.games} label="partidas" />
        <HomeStat value={stats.tournaments} label="torneos" />
        <HomeStat value={stats.brilliants} label="brillantes" />
        <HomeStat value={stats.encounters} label="enfrentamientos" />
      </div>
      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[16px] font-semibold text-tx1">Últimas partidas</h2>
            <Link href="/partidas" className="text-[13px] font-medium text-tx2 hover:text-accenthi">Ver todas</Link>
          </div>
          {recent.length === 0 ? (
            <EmptyState title="Aún no hay partidas almacenadas" />
          ) : (
            <ul className="flex flex-col gap-2">
              {recent.map((g) => (
                <li key={g.id}>
                  <Link href={`/partidas/ver?id=${g.id}`} className="flex items-center justify-between gap-3 ct-glass rounded-lg border border-line bg-bg2 px-4 py-3 transition-colors hover:border-accent/50">
                    <span className="min-w-0 flex-1 truncate text-[13.5px] text-tx1">
                      <span className="font-medium">{g.white}</span><span className="mx-1.5 text-tx3">vs</span><span className="font-medium">{g.black}</span>
                    </span>
                    <span className="shrink-0 font-mono text-[12.5px] text-tx2">{resultShort(g.result)}</span>
                    <span className="hidden shrink-0 text-[12px] text-tx3 sm:block">{formatDate(g.date)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
        <div className="flex flex-col gap-6">
          <section>
            <h2 className="mb-3 text-[16px] font-semibold text-tx1">Enfrentamientos</h2>
            <Card>
              <ul className="flex flex-col divide-y divide-line">
                {matchups.map((m) => (
                  <li key={m.slug} className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
                    <Link href={`/enfrentamientos/ver?slug=${m.slug}`} className="text-[13.5px] font-medium text-tx1 hover:text-accenthi">{m.label}</Link>
                    <span className="font-mono text-[12.5px] text-tx2">{m.counters.winsA}–{m.counters.draws}–{m.counters.winsB}</span>
                  </li>
                ))}
              </ul>
            </Card>
          </section>
          <section>
            <h2 className="mb-3 text-[16px] font-semibold text-tx1">Campeones recientes</h2>
            {champions.length === 0 ? (
              <Card><p className="text-[13px] text-tx3">Todavía no hay campeones registrados.</p></Card>
            ) : (
              <ul className="flex flex-col gap-2">
                {champions.map((t) => (
                  <li key={t.id}>
                    <Link href={`/torneos/ver?id=${t.id}`} className="flex items-center justify-between gap-3 ct-glass rounded-lg border border-line bg-bg2 px-4 py-3 transition-colors hover:border-accent/50">
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5 truncate text-[13.5px] font-medium text-tx1">
                          <span className="truncate">{t.champion}</span>
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#D9A521" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-label="Campeón" role="img"><path d="M3 8l4 4 5-7 5 7 4-4v9H3V8Z" /></svg>
                        </span>
                        <span className="mt-0.5 block truncate text-[12px] text-tx3">{t.name}</span>
                      </span>
                      <span className="shrink-0 font-mono text-[11.5px] text-tx3">{t.division?.shortName ?? "—"}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </PageContainer>
  );
}
