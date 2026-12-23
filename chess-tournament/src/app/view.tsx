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
      <header className="ct-hero relative mb-7 overflow-hidden rounded-[26px] border border-line px-5 py-7 sm:px-8 sm:py-9">
        <div className="ct-hero-glow" aria-hidden="true" />
        <div className="relative z-10 grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_260px]">
          <div className="max-w-2xl">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-accent/25 bg-accentdim px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-accenthi">
              <span className="h-1.5 w-1.5 rounded-full bg-accenthi shadow-[0_0_10px_rgba(154,203,104,0.8)]" />
              Chess Tournament · Arena competitiva
            </div>
            <h1 className="max-w-xl text-3xl font-extrabold leading-[1.08] tracking-[-0.04em] text-tx1 sm:text-4xl lg:text-[46px]">
              Cada partida escribe <span className="text-accenthi">la historia.</span>
            </h1>
            <p className="mt-4 max-w-lg text-sm leading-6 text-tx2 sm:text-[15px]">
              El punto de encuentro de nuestros torneos, jugadores y grandes momentos sobre el tablero.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/categorias" className="ct-hero-primary inline-flex h-11 items-center justify-center rounded-xl px-5 text-[13px] font-bold text-[#11150e]">
                <TrophyIcon /><span className="ml-2">Explorar torneos</span>
              </Link>
              <Link href="/partidas" className="inline-flex h-11 items-center justify-center rounded-xl border border-white/10 bg-white/[0.045] px-5 text-[13px] font-semibold text-tx1 transition-colors hover:border-accent/35 hover:bg-white/[0.07]">
                Ver partidas <span className="ml-2 text-accenthi">↗</span>
              </Link>
            </div>
          </div>
          <div className="ct-hero-board mx-auto hidden w-full max-w-[230px] rounded-2xl border border-white/10 p-2.5 lg:block" aria-hidden="true">
            <div className="grid grid-cols-4 overflow-hidden rounded-lg">
              {Array.from({ length: 16 }, (_, i) => (
                <div key={i} className={`ct-board-square aspect-square ${(Math.floor(i / 4) + i % 4) % 2 === 0 ? "ct-board-light" : "ct-board-dark"}`}>
                  {([0, 3, 12, 15].includes(i)) ? <span className="text-2xl opacity-80">{i === 0 || i === 15 ? "♜" : "♞"}</span> : null}
                  {i === 5 || i === 10 ? <span className="text-2xl text-accenthi/90">♟</span> : null}
                </div>
              ))}
            </div>
            <div className="mt-2 flex items-center justify-between px-1 text-[9px] font-semibold uppercase tracking-[0.17em] text-tx3">
              <span>Strategy</span><span>Precision</span><span>Legacy</span>
            </div>
          </div>
        </div>
        <div className="relative z-10 mt-8 grid grid-cols-2 gap-2 border-t border-white/[0.09] pt-5 sm:grid-cols-4 sm:gap-5">
          <div><div className="font-display text-2xl font-extrabold tracking-tight text-tx1">{stats.games}</div><div className="mt-1 text-[10px] font-semibold uppercase tracking-[0.13em] text-tx3">Partidas</div></div>
          <div><div className="font-display text-2xl font-extrabold tracking-tight text-tx1">{stats.tournaments}</div><div className="mt-1 text-[10px] font-semibold uppercase tracking-[0.13em] text-tx3">Torneos</div></div>
          <div><div className="font-display text-2xl font-extrabold tracking-tight text-tx1">{stats.brilliants}</div><div className="mt-1 text-[10px] font-semibold uppercase tracking-[0.13em] text-tx3">Jugadas brillantes</div></div>
          <div><div className="font-display text-2xl font-extrabold tracking-tight text-tx1">{stats.encounters}</div><div className="mt-1 text-[10px] font-semibold uppercase tracking-[0.13em] text-tx3">Enfrentamientos</div></div>
        </div>
      </header>
      <section aria-label="Secciones principales" className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <Link href="/categorias" className="ct-feature-card group relative overflow-hidden rounded-2xl border border-line bg-bg2 p-5">
          <div className="ct-feature-orb" aria-hidden="true" />
          <div className="relative z-10 flex h-full min-h-[142px] flex-col">
            <div className="mb-5 flex h-10 w-10 items-center justify-center rounded-xl border border-amber/20 bg-amber/10 text-amber"><TrophyIcon /></div>
            <h2 className="text-lg font-bold text-tx1">Torneos</h2>
            <p className="mt-1.5 max-w-xs text-[12px] leading-5 text-tx2">Categorías, divisiones, campeones e historial de competencias.</p>
            <span className="mt-auto pt-4 text-[11px] font-bold uppercase tracking-[0.12em] text-accenthi">Explorar <span className="ml-1 transition-transform group-hover:translate-x-1">→</span></span>
          </div>
        </Link>
        <Link href="/gran-torneo" className="ct-feature-card ct-feature-card-gold group relative overflow-hidden rounded-2xl border border-line bg-bg2 p-5">
          <div className="ct-feature-orb" aria-hidden="true" />
          <div className="relative z-10 flex h-full min-h-[142px] flex-col">
            <div className="mb-5 flex h-10 w-10 items-center justify-center rounded-xl border border-amber/20 bg-amber/10 text-amber"><TrophyIcon /></div>
            <h2 className="text-lg font-bold text-tx1">Gran Torneo</h2>
            <p className="mt-1.5 max-w-xs text-[12px] leading-5 text-tx2">La eliminatoria final entre los representantes de las divisiones.</p>
            <span className="mt-auto pt-4 text-[11px] font-bold uppercase tracking-[0.12em] text-amber">La gran final <span className="ml-1 transition-transform group-hover:translate-x-1">→</span></span>
          </div>
        </Link>
        <Link href="/partidas" className="ct-feature-card group relative overflow-hidden rounded-2xl border border-line bg-bg2 p-5">
          <div className="ct-feature-orb" aria-hidden="true" />
          <div className="relative z-10 flex h-full min-h-[142px] flex-col">
            <div className="mb-5 flex h-10 w-10 items-center justify-center rounded-xl border border-accent/20 bg-accentdim text-accenthi"><GamesIcon /></div>
            <h2 className="text-lg font-bold text-tx1">Partidas</h2>
            <p className="mt-1.5 max-w-xs text-[12px] leading-5 text-tx2">Explora encuentros, reproduce partidas y consulta sus análisis.</p>
            <span className="mt-auto pt-4 text-[11px] font-bold uppercase tracking-[0.12em] text-accenthi">Ver archivo <span className="ml-1 transition-transform group-hover:translate-x-1">→</span></span>
          </div>
        </Link>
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
