"use client";

// Historial de un duelo entre divisiones (?slug=c1a-c1b).

import Link from "next/link";
import { useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { Breadcrumbs, Card, ConfigNotice, EmptyState, Label, Notice, PageContainer, PageTitle } from "@/components/ui";
import { divisionShort, formatDate, resultShort } from "@/lib/format";
import { getMatchupBySlug, getMatchupDetail } from "@/lib/db";
import { useAsyncData } from "@/lib/use-async";
import { ChampionCrown } from "@/components/ChampionCrown";

export function EnfrentamientoVerView() {
  const params = useSearchParams();
  const slug = (params.get("slug") ?? "").toLowerCase();
  const loader = useMemo(
    () => async () => {
      const matchup = await getMatchupBySlug(slug);
      if (!matchup) return null;
      return getMatchupDetail(matchup.codeA, matchup.codeB);
    },
    [slug]
  );
  const state = useAsyncData(loader, [slug]);

  if (state.phase === "no-config") return <PageContainer><ConfigNotice /></PageContainer>;
  if (state.phase === "error") return <PageContainer><Notice kind="error">No se pudo cargar el duelo: {state.message}</Notice></PageContainer>;
  if (state.phase === "loading") return null;
  const data = state.data;
  if (!data) {
    return (
      <PageContainer>
        <Breadcrumbs items={[{ label: "Inicio", href: "/" }, { label: "Enfrentamientos", href: "/enfrentamientos" }]} />
        <EmptyState title="Duelo no encontrado" hint="Los duelos válidos son 1A vs 1B, 2A vs 2B, 3A vs 3B y 4A vs 4B." actionHref="/enfrentamientos" actionLabel="Ver todos los duelos" />
      </PageContainer>
    );
  }
  const { divisionA, divisionB, counters, encounters } = data;
  const shortA = divisionShort(divisionA.code);
  const shortB = divisionShort(divisionB.code);
  const qualification = encounters.find((e) => e.isQualification && (e.result === "A" || e.result === "B"));
  const matchupChampion = qualification?.result === "A" ? { name: qualification.playerA, short: shortA } : qualification?.result === "B" ? { name: qualification.playerB, short: shortB } : null;
  const resultBadge = (result: string | null) => {
    if (result === "A") return { text: `Ganó ${shortA}`, cls: "text-accenthi border-accent/40 bg-accentdim" };
    if (result === "B") return { text: `Ganó ${shortB}`, cls: "text-accenthi border-accent/40 bg-accentdim" };
    if (result === "DRAW") return { text: "Empate", cls: "text-tx2 border-linest bg-bg3" };
    return { text: "Pendiente", cls: "text-tx3 border-line bg-bg2" };
  };
  return (
    <PageContainer>
      <Breadcrumbs items={[{ label: "Inicio", href: "/" }, { label: "Enfrentamientos", href: "/enfrentamientos" }, { label: `${shortA} vs ${shortB}` }]} />
      <PageTitle title={`${divisionA.name.replace(/\s*[—–-]\s*/g, " / ")} vs ${divisionB.name.replace(/\s*[—–-]\s*/g, " / ")}`} subtitle={`Duelo directo ${shortA} vs ${shortB}: historial y victorias.`} />
      <Card className="!p-5">
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-lg border border-line bg-bg3 px-3 py-3 text-center"><p className="font-mono text-[26px] font-semibold leading-8 text-tx1">{counters.winsA}</p><Label>Victorias {shortA}</Label></div>
          <div className="rounded-lg border border-line bg-bg3 px-3 py-3 text-center"><p className="font-mono text-[26px] font-semibold leading-8 text-tx1">{counters.draws}</p><Label>Empates</Label></div>
          <div className="rounded-lg border border-line bg-bg3 px-3 py-3 text-center"><p className="font-mono text-[26px] font-semibold leading-8 text-tx1">{counters.winsB}</p><Label>Victorias {shortB}</Label></div>
        </div>
        <p className="mt-3 text-center text-[11.5px] text-tx3">Sobre {counters.total} resultado{counters.total === 1 ? "" : "s"} registrado{counters.total === 1 ? "" : "s"}.</p>
      </Card>
      <Card className="!mt-4 !p-4">
        {matchupChampion ? (
          <div className="flex items-center justify-center gap-2 text-center">
            <ChampionCrown tier="diamond" size={20} />
            <div><p className="text-[10px] font-semibold uppercase tracking-wider text-tx3">Ganador del enfrentamiento entre divisiones</p><p className="text-[14px] font-bold text-tx1">{matchupChampion.name} ({matchupChampion.short})</p></div>
          </div>
        ) : (
          <p className="text-center text-[12.5px] text-tx3">La partida decisiva de clasificación todavía no se ha registrado.</p>
        )}
      </Card>
      <h2 className="mb-3 mt-8 text-[16px] font-semibold text-tx1">Historial</h2>
      {encounters.length === 0 ? (
        <EmptyState title="Aún no hay enfrentamientos entre estas divisiones" hint="Se registran desde el panel de administración." />
      ) : (
        <ul className="flex flex-col gap-2.5">
          {encounters.map((e) => {
            const badge = resultBadge(e.result);
            return (
              <li key={e.id} className="rounded-[10px] border border-line bg-bg2 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 text-[14px] font-medium text-tx1">
                      <span className="rounded border border-linest bg-bg3 px-1.5 py-0.5 font-mono text-[11px] text-tx2">{shortA}</span>
                      {e.playerA}<span className="text-tx3">vs</span>{e.playerB}{e.isQualification ? <span className="rounded border border-accent/40 bg-accentdim px-1.5 py-0.5 text-[10px] font-semibold text-accenthi">DECISIVA</span> : null}
                      <span className="rounded border border-linest bg-bg3 px-1.5 py-0.5 font-mono text-[11px] text-tx2">{shortB}</span>
                    </p>
                    <p className="mt-1 text-[12.5px] text-tx3">{formatDate(e.date)}</p>
                  </div>
                  <span className={`shrink-0 rounded-md border px-2 py-1 text-[12px] font-semibold ${badge.cls}`}>{badge.text}</span>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-line pt-3">
                  {e.game ? (
                    <Link href={`/partidas/ver?id=${e.game.id}`} className="text-[13px] font-medium text-accent hover:text-accenthi">Ver partida ({e.game.white} vs {e.game.black}, {resultShort(e.game.result)}) →</Link>
                  ) : (<span className="text-[12.5px] text-tx3">Sin partida asociada</span>)}
                  {e.playerAColor === "black" ? <span className="text-[11.5px] text-tx3">({e.playerA} jugó con negras)</span> : null}
                </div>
                {e.notes ? <p className="mt-2 text-[12.5px] leading-5 text-tx2">{e.notes}</p> : null}
              </li>
            );
          })}
        </ul>
      )}
      {encounters.some((e) => !e.result) ? (
        <div className="mt-4"><Notice kind="info">Algunos enfrentamientos no tienen resultado registrado y no se contabilizan en los contadores.</Notice></div>
      ) : null}
    </PageContainer>
  );
}
