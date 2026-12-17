import { Breadcrumbs, EmptyState, PageContainer, PageTitle } from "@/components/ui";
import { NotableMoveCard } from "@/components/NotableMoveCard";
import { prisma } from "@/lib/prisma";
import { JSONparseMoves } from "../shared";

export const dynamic = "force-dynamic";
export const metadata = { title: "Jugadas brillantes" };

export default async function BrilliantMovesPage() {
  const rows = await prisma.notableMove.findMany({
    where: { classification: "brilliant" },
    orderBy: [{ game: { sortDate: "desc" } }, { ply: "asc" }],
    take: 100,
    include: {
      game: {
        select: {
          id: true,
          white: true,
          black: true,
          date: true,
          event: true,
          isDemo: true,
          moves: true,
          tournament: { select: { id: true, name: true } },
          division: { select: { code: true, shortName: true, name: true } },
        },
      },
    },
  })

  // from/to de cada jugada desde el JSON de movimientos del juego
  const cards = rows
    .map((r) => {
      const mv = JSONparseMoves(r.game.moves).find((m) => m.ply === r.ply)
      if (!mv) return null
      const { moves: _moves, ...game } = r.game
      return { data: { ...r, game: game as never }, from: mv.from, to: mv.to }
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)

  return (
    <PageContainer>
      <Breadcrumbs
        items={[{ label: "Inicio", href: "/" }, { label: "Jugadas destacadas" }, { label: "Brillantes" }]}
      />
      <PageTitle title="Jugadas brillantes" subtitle="Según las anotaciones de los PGN." />
      {cards.length === 0 ? (
        <EmptyState
          title="Aún no hay jugadas brillantes"
          hint="Aparecen al importar PGN con jugadas anotadas como brillantes."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map(({ data, from, to }) => (
            <NotableMoveCard key={data.id} move={data} from={from} to={to} />
          ))}
        </div>
      )}
    </PageContainer>
  )
}
