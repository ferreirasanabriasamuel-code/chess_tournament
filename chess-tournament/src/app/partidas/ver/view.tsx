"use client";

// Visor de una partida (?id=N&ply=P): el GameViewer recibe los datos del motor
// ya calculados (el worker de GitHub Actions los escribió en la base).

import { useSearchParams } from "next/navigation";
import { useMemo } from "react";
import { Breadcrumbs, ConfigNotice, DemoBadge, EmptyState, LoadingBlock, Notice, PageContainer } from "@/components/ui";
import { GameViewer, type ViewerGameInfo } from "@/components/GameViewer";
import { formatTimeControl } from "@/lib/format";
import { getGameForViewer } from "@/lib/db";
import { useAsyncData } from "@/lib/use-async";

export function PartidaVerView() {
  const params = useSearchParams();
  const gameId = Number(params.get("id") ?? "");
  const plyParam = params.get("ply");
  const startPly = plyParam ? Math.max(0, parseInt(plyParam, 10) || 0) : 0;

  const loader = useMemo(
    () => () => (Number.isSafeInteger(gameId) && gameId > 0 ? getGameForViewer(gameId) : Promise.resolve(null)),
    [gameId]
  );
  const state = useAsyncData(loader, [gameId]);

  if (state.phase === "no-config") return <PageContainer><ConfigNotice /></PageContainer>;
  if (state.phase === "error") {
    return <PageContainer><Notice kind="error">No se pudo cargar la partida: {state.message}</Notice></PageContainer>;
  }
  if (state.phase === "loading") return <PageContainer><LoadingBlock label="Cargando la partida…" /></PageContainer>;
  const data = state.data;
  if (!data) {
    return (
      <PageContainer>
        <Breadcrumbs items={[{ label: "Inicio", href: "/" }, { label: "Partidas", href: "/partidas" }]} />
        <EmptyState title="Partida no encontrada" hint="Puede que el enlace sea antiguo o que la partida se haya eliminado." actionHref="/partidas" actionLabel="Ver todas las partidas" />
      </PageContainer>
    );
  }

  const { game, parsed } = data;
  const headers = (() => { try { return JSON.parse(game.headers) as Record<string, string>; } catch { return {}; } })();

  const info: ViewerGameInfo = {
    id: game.id, white: game.white, black: game.black,
    whiteElo: game.whiteElo, blackElo: game.blackElo,
    date: game.date, event: game.event, result: game.result,
    eco: game.eco, openingName: game.openingName, isDemo: game.isDemo,
    tournamentName: data.tournament?.name ?? null, divisionName: data.division?.name ?? null,
    timeControl: formatTimeControl(headers.TimeControl), termination: headers.Termination || null,
    analysisStatus: game.analysisStatus, analysisEngine: game.analysisEngine,
    analysisDepth: game.analysisDepth, analyzedAt: game.analyzedAt ?? null,
    accuracyWhite: game.accuracyWhite, accuracyBlack: game.accuracyBlack,
    analysisStats: (() => { try { return game.analysisStats ? JSON.parse(game.analysisStats) : null; } catch { return null; } })(),
  };

  const breadcrumbs: { label: string; href?: string }[] = [
    { label: "Inicio", href: "/" }, { label: "Partidas", href: "/partidas" },
  ];
  if (data.encounter) {
    breadcrumbs.push({
      label: `Enfrentamiento ${data.encounter.divisionA.shortName} vs ${data.encounter.divisionB.shortName}`,
      href: `/enfrentamientos/ver?slug=${`${data.encounter.divisionA.code}-${data.encounter.divisionB.code}`.toLowerCase()}`,
    });
  } else if (data.division) {
    breadcrumbs.push({ label: data.division.name, href: `/categorias/ver?code=${data.division.code}` });
  }
  if (data.tournament) breadcrumbs.push({ label: data.tournament.name, href: `/torneos/ver?id=${data.tournament.id}` });
  breadcrumbs.push({ label: `${game.white} vs ${game.black}` });

  return (
    <PageContainer>
      <Breadcrumbs items={breadcrumbs} />
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <h1 className="text-[22px] font-semibold leading-7 text-tx1">
          {game.white} <span className="text-tx3 font-normal">vs</span> {game.black}
        </h1>
        {game.isDemo ? <DemoBadge /> : null}
      </div>
      {parsed.errors && parsed.errors.length > 0 ? (
        <div className="mb-4"><Notice kind="warning">El PGN original contenía problemas que se conservan en el registro: {parsed.errors.join(" · ")}</Notice></div>
      ) : null}
      <GameViewer game={info} moves={parsed.moves} initialFen={parsed.initialFen} startPly={startPly} />
      <p className="mt-6 text-[12.5px] text-tx3">
        {game.analysisStatus === "analyzed" || game.analysisStatus === "incomplete" ? (
          <>Análisis automático con {game.analysisEngine} · profundidad {game.analysisDepth} · Navegación con ← →{game.analysisStatus === "incomplete" ? " · ANÁLISIS INCOMPLETO" : ""}</>
        ) : ("Clasificaciones según el PGN original · Navegación con ← →")}
      </p>
    </PageContainer>
  );
}
