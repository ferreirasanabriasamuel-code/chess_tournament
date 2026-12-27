"use client";

// Portada: estadísticas reales de la base, últimas partidas, contadores de los
// cuatro duelos entre divisiones y campeones recientes. Todo se pide a Supabase
// con la clave anon (RLS de lectura pública).

import Link from "next/link";
import {
  Card, CompactLink, ConfigNotice, EmptyState, Notice,
  PageContainer,
} from "@/components/ui";
import { formatDate, resultShort } from "@/lib/format";
import { getHomeStats, getMatchupsOverview, getRecentChampions, getRecentSilverChampions, getRecentGames } from "@/lib/db";
import { useAsyncData } from "@/lib/use-async";
import { ChampionCrown } from "@/components/ChampionCrown";

const icon = { size: 22, attrs: { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true } };
const smallIcon = { size: 16, attrs: { ...icon.attrs } };

const TrophyIcon = () => (<svg width={icon.size} height={icon.size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21 4h-3V3a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1v1H3a1 1 0 0 0-1 1v3a4 4 0 0 0 4 4h1.54A6 6 0 0 0 11 13.91V16h-1a3 3 0 0 0-3 3v2a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1v-2a3 3 0 0 0-3-3h-1v-2.09A6 6 0 0 0 16.46 12H18a4 4 0 0 0 4-4V5a1 1 0 0 0-1-1M6 10a2 2 0 0 1-2-2V6h2v2a6 6 0 0 0 .35 2Zm8 8a1 1 0 0 1 1 1v1H9v-1a1 1 0 0 1 1-1Zm2-10a4 4 0 0 1-8 0V4h8Zm4 0a2 2 0 0 1-2 2h-.35A6 6 0 0 0 18 8V6h2Z" /></svg>);
const SwordsIcon = () => (<svg width={icon.size} height={icon.size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path fill="currentColor" d="m19.05 21.6l-2.925-2.9l-1.5 1.5q-.275.275-.7.275t-.7-.275q-.575-.575-.575-1.425t.575-1.425l4.225-4.225q.575-.575 1.425-.575t1.425.575q.275.275.275.7t-.275.7l-1.5 1.5l2.9 2.925q.3.3.3.7t-.3.7l-1.25 1.25q-.3.3-.7.3t-.7-.3M21.7 6.2L10.65 17.25l.125.1q.575.575.575 1.425t-.575 1.425q-.275.275-.7.275t-.7-.275l-1.5-1.5l-2.925 2.9q-.3.3-.7.3t-.7-.3L2.3 20.35q-.3-.3-.3-.7t.3-.7l2.9-2.925l-1.5-1.5q-.275-.275-.275-.7t.275-.7q.575-.575 1.425-.575t1.425.575l.1.125L17.425 2.475q.275-.275.638-.425t.762-.15H21q.425 0 .713.288T22 2.9v2.575q0 .2-.075.388T21.7 6.2M8.35 9.425l.6-.575l.575-.6l-.575.6zm-2.125.7l-3.65-3.65Q2.3 6.2 2.15 5.838T2 5.075V2.9q0-.425.288-.712T3 1.9h2.175q.4 0 .763.15t.637.425L10.25 6.15q.3.3.288.7t-.313.7q-.3.275-.7.288t-.7-.288L5.175 3.9H4v1.175l3.65 3.65q.275.275.275.688t-.275.712q-.3.3-.712.3t-.713-.3m3.025 5.7L20 5.075V3.9h-1.175L8.075 14.65zm0 0l-.6-.575l-.575-.6l.575.6z" /></svg>);
const GamesIcon = () => (<svg width={smallIcon.size} height={smallIcon.size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M10 2H3c-.55 0-1 .45-1 1v7c0 .55.45 1 1 1h7c.55 0 1-.45 1-1V3c0-.55-.45-1-1-1M9 9H4V4h5zm8.5 4c-2.48 0-4.5 2.02-4.5 4.5s2.02 4.5 4.5 4.5s4.5-2.02 4.5-4.5s-2.02-4.5-4.5-4.5m0 7a2.5 2.5 0 0 1 0-5a2.5 2.5 0 0 1 0 5m-7.96-6.96L6.5 16.09l-3.04-3.05l-1.42 1.42l3.05 3.04l-3.05 3.04l1.42 1.42l3.04-3.05l3.04 3.05l1.42-1.42l-3.05-3.04l3.05-3.04zM18.37 2.5c-.36-.62-1.38-.62-1.74 0l-4 7a1 1 0 0 0 .86 1.5h8c.36 0 .69-.19.86-.5c.18-.31.18-.69 0-1l-4-7ZM15.22 9l2.28-3.98L19.78 9h-4.55Z" /></svg>);
const BrightMoveIcon = () => (<span aria-hidden="true" className="inline-flex h-5 w-4 shrink-0 -translate-x-[1px] translate-y-[2px] items-center justify-center text-[17px] font-black leading-none tracking-[-0.12em]">!!</span>);
const ErrorIcon = () => (<svg width={smallIcon.size} height={smallIcon.size} viewBox="0 0 24 24" fill="none" aria-hidden="true"><path fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="m12 16l3.644 3.644a1.21 1.21 0 0 0 1.712 0l2.288-2.288a1.21 1.21 0 0 0 0-1.712L16 12l3.644-3.644a1.21 1.21 0 0 0 0-1.712l-2.288-2.288a1.21 1.21 0 0 0-1.712 0L12 8L8.356 4.356a1.21 1.21 0 0 0-1.712 0L4.356 6.644a1.21 1.21 0 0 0 0 1.712L8 12l-3.644 3.644a1.21 1.21 0 0 0 0 1.712l2.288 2.288a1.21 1.21 0 0 0 1.712 0z" /></svg>);
const BookIcon = () => (<svg width={smallIcon.size} height={smallIcon.size} {...smallIcon.attrs}><path d="M12 6.2C9.8 4.5 6.5 4 3 4.8v14c3.5-.8 6.8-.3 9 1.4 2.2-1.7 5.5-2.2 9-1.4v-14c-3.5-.8-6.8-.3-9 1.4Z" /><path d="M12 6.2v14" /></svg>);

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

  const [stats, recent, matchups, champions, silverChampions] = state.data;
  return (
    <PageContainer>
      <header className="ct-hero relative mb-7 overflow-hidden rounded-[26px] border border-line px-5 py-7 sm:px-8 sm:py-9">
        <div className="relative z-10 grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_260px]">
          <div className="max-w-2xl">
            <h1 className="max-w-xl text-3xl font-extrabold leading-[1.08] tracking-[-0.04em] text-tx1 sm:text-4xl lg:text-[46px]">
              Cada partida una <span className="text-accenthi">victoria.</span>
            </h1>
            <p className="mt-4 max-w-lg text-sm leading-6 text-tx2 sm:text-[15px]">
              El punto de encuentro de nuestros torneos, jugadores y grandes momentos sobre el tablero.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/categorias" className="ct-hero-primary inline-flex h-11 items-center justify-center rounded-xl px-5 text-[13px] font-bold text-[#11150e]">
                <TrophyIcon /><span className="ml-2">Explorar torneos</span>
              </Link>
              <Link href="/partidas" className="inline-flex h-11 items-center justify-center rounded-xl border border-white/10 bg-white/[0.045] px-5 text-[13px] font-semibold text-tx1 transition-colors hover:border-accent/35 hover:bg-white/[0.07]">
                Ver partidas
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
          <div className="relative z-10 flex h-full min-h-[142px] flex-col">
            <div className="mb-5 flex h-10 w-10 items-center justify-center rounded-xl border border-amber/20 bg-amber/10 text-amber"><TrophyIcon /></div>
            <h2 className="text-lg font-bold text-tx1">Torneos</h2>
            <p className="mt-1.5 max-w-xs text-[12px] leading-5 text-tx2">Categorías, divisiones, campeones e historial de competencias.</p>
            <span className="mt-auto pt-4 text-[11px] font-bold uppercase tracking-[0.12em] text-accenthi">Explorar </span>
          </div>
        </Link>
        <Link href="/gran-torneo" className="ct-feature-card ct-feature-card-gold group relative overflow-hidden rounded-2xl border border-line bg-bg2 p-5">
          <div className="relative z-10 flex h-full min-h-[142px] flex-col">
            <div className="mb-5 flex h-10 w-10 items-center justify-center rounded-xl border border-amber/20 bg-amber/10 text-amber"><svg width={icon.size} height={icon.size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7.21 15L2.66 7.14a2 2 0 0 1 .13-2.2L4.4 2.8A2 2 0 0 1 6 2h12a2 2 0 0 1 1.6.8l1.6 2.14a2 2 0 0 1 .14 2.2L16.79 15M11 12L5.12 2.2M13 12l5.88-9.8M8 7h8" /><circle cx="12" cy="17" r="5" /><path d="M12 18v-2h-.5" /></svg></div>
            <h2 className="text-lg font-bold text-tx1">Gran Torneo</h2>
            <p className="mt-1.5 max-w-xs text-[12px] leading-5 text-tx2">La eliminatoria final entre los representantes de las divisiones.</p>
            <span className="mt-auto pt-4 text-[11px] font-bold uppercase tracking-[0.12em] text-amber">La gran final </span>
          </div>
        </Link>
        <Link href="/partidas" className="ct-feature-card group relative overflow-hidden rounded-2xl border border-line bg-bg2 p-5">
          <div className="relative z-10 flex h-full min-h-[142px] flex-col">
            <div className="mb-5 flex h-10 w-10 items-center justify-center rounded-xl border border-accent/20 bg-accentdim text-accenthi"><GamesIcon /></div>
            <h2 className="text-lg font-bold text-tx1">Partidas</h2>
            <p className="mt-1.5 max-w-xs text-[12px] leading-5 text-tx2">Explora encuentros, reproduce partidas y consulta sus análisis.</p>
            <span className="mt-auto pt-4 text-[11px] font-bold uppercase tracking-[0.12em] text-accenthi">Ver archivo </span>
          </div>
        </Link>
      </section>
      <section aria-label="Accesos rápidos" className="mt-6">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-[13px] font-semibold text-tx1">Accesos rápidos</h2>
        </div>
        <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          <CompactLink href="/enfrentamientos" icon={<SwordsIcon />} label="Enfrentamientos" />
          <CompactLink href="/jugadas/brillantes" icon={<BrightMoveIcon />} label="Jugadas brillantes" />
          <CompactLink href="/jugadas/errores" icon={<ErrorIcon />} label="Errores" />
          <CompactLink href="/jugadas/aperturas" icon={<BookIcon />} label="Aperturas" />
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
            <div className="mb-3">
              <h2 className="text-[16px] font-semibold text-tx1">Campeones de plata</h2>
              <p className="mt-1 text-[11.5px] text-tx3">Ganadores de los duelos entre divisiones · Clasificados al Gran Torneo</p>
            </div>
            {silverChampions.length === 0 ? (
              <Card><p className="text-[13px] text-tx3">Todavía no hay clasificados registrados.</p></Card>
            ) : (
              <ul className="flex flex-col gap-2">
                {silverChampions.map((t) => (
                  <li key={t.id}>
                    <Link href="/gran-torneo" style={{ background: "linear-gradient(270deg, rgba(191,200,210,0.30) 0%, rgba(191,200,210,0.15) 48%, rgba(191,200,210,0.025) 100%)" }} className="group flex items-center justify-between gap-3 rounded-lg border border-[#AEB9C5]/30 px-4 py-3 transition-all hover:border-[#C8D0D9]/65 hover:brightness-110">
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5 truncate text-[13.5px] font-semibold text-tx1">
                          <span className="truncate">{t.champion}</span>
                          <ChampionCrown tier="silver" size={21} />
                        </span>
                        <span className="mt-0.5 block truncate text-[12px] text-tx3">{t.matchup}</span>
                      </span>
                      <span className="shrink-0 rounded-full border border-[#AEB9C5]/25 bg-white/[0.04] px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-[#C8D0D9]">Clasificado</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section>
            <h2 className="mb-3 text-[16px] font-semibold text-tx1">Campeones recientes</h2>
            {champions.length === 0 ? (
              <Card><p className="text-[13px] text-tx3">Todavía no hay campeones registrados.</p></Card>
            ) : (
              <ul className="flex flex-col gap-2">
                {champions.map((t) => (
                  <li key={t.id}>
                    <Link href={`/torneos/ver?id=${t.id}`} style={{ background: "linear-gradient(270deg, rgba(185,120,77,0.28) 0%, rgba(185,120,77,0.14) 48%, rgba(185,120,77,0.025) 100%)" }} className="flex items-center justify-between gap-3 ct-glass rounded-lg border border-[#B9784D]/30 px-4 py-3 transition-all hover:border-[#B9784D]/60 hover:brightness-110">
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5 truncate text-[13.5px] font-medium text-tx1">
                          <span className="truncate">{t.champion}</span>
                          <ChampionCrown tier="bronze" size={20} />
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
