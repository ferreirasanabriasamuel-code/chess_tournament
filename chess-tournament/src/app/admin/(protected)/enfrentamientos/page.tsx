import { PageContainer, PageTitle } from "@/components/ui";
import { EncounterManager } from "@/components/admin/EncounterManager";
import { prisma } from "@/lib/prisma";
import { MATCHUP_PAIRINGS } from "@/lib/queries";

export const dynamic = "force-dynamic";
export const metadata = { title: "Enfrentamientos · Admin" };

export default async function AdminEncountersPage() {
  const [divisions, encounters, games] = await Promise.all([
    prisma.division.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.encounter.findMany({
      orderBy: [{ sortDate: "desc" }, { id: "desc" }],
      include: { divisionA: true, divisionB: true },
    }),
    prisma.game.findMany({
      orderBy: { id: "desc" },
      select: { id: true, white: true, black: true, result: true },
    }),
  ])

  return (
    <PageContainer>
      <PageTitle
        title="Enfrentamientos entre divisiones"
        subtitle="Registra los duelos 1A vs 1B, 2A vs 2B, 3A vs 3B y 4A vs 4B. Los contadores públicos se calculan a partir de los resultados que registres aquí."
      />
      <EncounterManager
        divisions={divisions.map((d) => ({ id: d.id, code: d.code, name: d.name, shortName: d.shortName }))}
        encounters={encounters.map((e) => ({
          id: e.id,
          divisionACode: e.divisionA.code,
          divisionBCode: e.divisionB.code,
          date: e.date,
          playerA: e.playerA,
          playerB: e.playerB,
          playerAColor: e.playerAColor,
          result: e.result,
          gameId: e.gameId,
          notes: e.notes,
          isDemo: e.isDemo,
        }))}
        games={games.map((g) => ({
          id: g.id,
          label: `${g.white} vs ${g.black} (${g.result})`,
          tournamentId: null,
          result: g.result,
        }))}
        pairings={MATCHUP_PAIRINGS}
      />
    </PageContainer>
  )
}
