import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs, PageContainer } from "@/components/ui";
import { GameEditForm, type EditableMove } from "@/components/admin/GameEditForm";
import { AnalysisPanel } from "@/components/admin/AnalysisPanel";
import { DeleteButton } from "@/components/AdminActions";
import { prisma } from "@/lib/prisma";
import type { ParsedMove } from "@/lib/pgn/parser";

export const dynamic = "force-dynamic";

export default async function AdminGameEditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const gameId = parseInt(id, 10)
  if (Number.isNaN(gameId)) notFound()

  const game = await prisma.game.findUnique({ where: { id: gameId } })
  if (!game) notFound()

  const [divisions, tournaments] = await Promise.all([
    prisma.division.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.tournament.findMany({ orderBy: { name: "asc" }, include: { division: true } }),
  ])

  const data = JSON.parse(game.moves) as { moves: ParsedMove[] }
  const moves: EditableMove[] = (data.moves ?? []).map((m) => ({
    ply: m.ply,
    label: `${m.moveNumber}${m.color === "white" ? "." : "…"} ${m.san}`,
    classification: m.classification ?? null,
    evalText: m.evalText ?? null,
    comment: m.comment ?? null,
  }))

  return (
    <PageContainer>
      <Breadcrumbs
        items={[
          { label: "Admin", href: "/admin" },
          { label: "Partidas", href: "/admin/partidas" },
          { label: `${game.white} vs ${game.black}` },
        ]}
      />
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-semibold leading-7 text-tx1">
            {game.white} <span className="font-normal text-tx3">vs</span> {game.black}
          </h1>
          <p className="mt-1 text-[13px] text-tx2">
            {game.plyCount} media-jugadas · resultado {game.result} ·{" "}
            <Link href={`/partidas/${game.id}`} className="text-accent hover:text-accenthi">
              ver en la web pública
            </Link>
          </p>
        </div>
        <DeleteButton
          url={`/api/admin/games/${game.id}`}
          confirmText={`¿Eliminar la partida ${game.white} vs ${game.black}? Se borrarán también sus jugadas destacadas. Esta acción no se puede deshacer.`}
          label="Eliminar partida"
          redirectTo="/admin/partidas"
        />
      </div>

      <AnalysisPanel gameId={game.id} />

      <div className="mt-5">
        <GameEditForm
          gameId={game.id}
          initial={{
            white: game.white,
            black: game.black,
            date: (game.date ?? "").replace(/\./g, "-"),
            eco: game.eco ?? "",
            openingName: game.openingName ?? "",
            divisionId: game.divisionId ? String(game.divisionId) : "",
            tournamentId: game.tournamentId ? String(game.tournamentId) : "",
          }}
          divisions={divisions.map((d) => ({ id: d.id, code: d.code, name: d.name, shortName: d.shortName }))}
          tournaments={tournaments.map((t) => ({ id: t.id, name: t.name, divisionId: t.divisionId }))}
          moves={moves}
          pgnOriginal={game.pgnOriginal}
        />
      </div>
    </PageContainer>
  )
}
