import {
  Breadcrumbs,
  DemoBadge,
  Notice,
  PageContainer,
} from "@/components/ui";
import { GameViewer, type ViewerGameInfo } from "@/components/GameViewer";
import { getGameForViewer } from "@/lib/queries";
import { formatTimeControl } from "@/lib/format";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function GamePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ply?: string }>;
}) {
  const { id } = await params
  const { ply } = await searchParams
  const gameId = parseInt(id, 10)
  if (Number.isNaN(gameId)) notFound()

  const data = await getGameForViewer(gameId)
  if (!data) notFound()

  const { game, parsed } = data
  const startPly = ply ? Math.max(0, parseInt(ply, 10) || 0) : 0

  // Encabezados originales completos (guardados en la importación): de aquí
  // salen el control de tiempo y la terminación, sin inventar nada.
  const headers = (() => {
    try {
      return JSON.parse(game.headers) as Record<string, string>
    } catch {
      return {}
    }
  })()

  const info: ViewerGameInfo = {
    id: game.id,
    white: game.white,
    black: game.black,
    whiteElo: game.whiteElo,
    blackElo: game.blackElo,
    date: game.date,
    event: game.event,
    result: game.result,
    eco: game.eco,
    openingName: game.openingName,
    isDemo: game.isDemo,
    tournamentName: game.tournament?.name ?? null,
    divisionName: game.division?.name ?? null,
    timeControl: formatTimeControl(headers.TimeControl),
    termination: headers.Termination || null,
    analysisStatus: game.analysisStatus,
    analysisEngine: game.analysisEngine,
    analysisDepth: game.analysisDepth,
    analyzedAt: game.analyzedAt?.toISOString() ?? null,
    accuracyWhite: game.accuracyWhite,
    accuracyBlack: game.accuracyBlack,
    analysisStats: (() => {
      try {
        return game.analysisStats ? JSON.parse(game.analysisStats) : null
      } catch {
        return null
      }
    })(),
  }

  const breadcrumbs: { label: string; href?: string }[] = [{ label: "Inicio", href: "/" }, { label: "Partidas", href: "/partidas" }]
  if (game.encounter) {
    breadcrumbs.push({ label: `Enfrentamiento ${game.encounter.divisionA.shortName} vs ${game.encounter.divisionB.shortName}`, href: `/enfrentamientos/${game.encounter.divisionA.code}-${game.encounter.divisionB.code}`.toLowerCase() })
  } else if (game.division) {
    breadcrumbs.push({ label: game.division.name, href: `/categorias/${game.division.code}` })
  }
  if (game.tournament) {
    breadcrumbs.push({ label: game.tournament.name, href: `/torneos/${game.tournament.id}` })
  }
  breadcrumbs.push({ label: `${game.white} vs ${game.black}` })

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
        <div className="mb-4">
          <Notice kind="warning">
            El PGN original contenía problemas que se conservan en el registro: {parsed.errors.join(" · ")}
          </Notice>
        </div>
      ) : null}

      <GameViewer game={info} moves={parsed.moves} initialFen={parsed.initialFen} startPly={startPly} />

      <p className="mt-6 text-[12.5px] text-tx3">
        {game.analysisStatus === "analyzed" || game.analysisStatus === "incomplete" ? (
          <>
            Análisis automático con {game.analysisEngine} · profundidad {game.analysisDepth} · Navegación con ← →
            {game.analysisStatus === "incomplete" ? " · ANÁLISIS INCOMPLETO" : ""}
          </>
        ) : (
          "Clasificaciones según el PGN original · Navegación con ← →"
        )}
      </p>
    </PageContainer>
  )
}
