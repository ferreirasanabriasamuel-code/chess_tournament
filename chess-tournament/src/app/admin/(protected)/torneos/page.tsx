import { PageContainer, PageTitle } from "@/components/ui";
import { TournamentManager } from "@/components/admin/TournamentManager";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const metadata = { title: "Torneos · Admin" };

export default async function AdminTournamentsPage() {
  const [divisions, tournaments, games] = await Promise.all([
    prisma.division.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.tournament.findMany({
      orderBy: [{ sortDate: "desc" }, { id: "desc" }],
      include: { _count: { select: { games: true } } },
    }),
    prisma.game.findMany({
      orderBy: { id: "desc" },
      select: { id: true, white: true, black: true, result: true, tournamentId: true },
    }),
  ])

  return (
    <PageContainer>
      <PageTitle
        title="Torneos"
        subtitle="Crea, edita y elimina torneos; registra finalistas, campeones y asocia la partida final de cada uno."
      />
      <TournamentManager
        divisions={divisions.map((d) => ({ id: d.id, code: d.code, name: d.name, shortName: d.shortName }))}
        tournaments={tournaments.map((t) => ({
          id: t.id,
          name: t.name,
          divisionId: t.divisionId,
          date: t.date,
          location: t.location,
          finalist1: t.finalist1,
          finalist2: t.finalist2,
          result: t.result,
          champion: t.champion,
          notes: t.notes,
          finalGameId: t.finalGameId,
          isDemo: t.isDemo,
          gameCount: t._count.games,
        }))}
        games={games.map((g) => ({
          id: g.id,
          label: `${g.white} vs ${g.black} (${g.result})`,
          tournamentId: g.tournamentId,
          result: g.result,
        }))}
      />
    </PageContainer>
  )
}
