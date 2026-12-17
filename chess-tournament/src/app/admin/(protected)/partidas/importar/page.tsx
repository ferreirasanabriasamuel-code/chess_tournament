import { Breadcrumbs, PageContainer, PageTitle } from "@/components/ui";
import { ImportFlow } from "@/components/admin/ImportFlow";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const metadata = { title: "Importar PGN · Admin" };

export default async function ImportPage() {
  const [divisions, tournaments, encounters] = await Promise.all([
    prisma.division.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.tournament.findMany({ orderBy: { name: "asc" }, include: { division: true } }),
    prisma.encounter.findMany({
      orderBy: { id: "desc" },
      include: { divisionA: true, divisionB: true },
    }),
  ])

  return (
    <PageContainer>
      <Breadcrumbs items={[{ label: "Admin", href: "/admin" }, { label: "Importar PGN" }]} />
      <PageTitle
        title="Importar partida desde PGN"
        subtitle="Flujo recomendado: analiza la partida con Mouseslip u otra herramienta, descarga el PGN anotado y súbelo aquí. Primero se revisa la información detectada y después se confirma."
      />
      <ImportFlow
        divisions={divisions.map((d) => ({ id: d.id, code: d.code, name: d.name, shortName: d.shortName }))}
        tournaments={tournaments.map((t) => ({ id: t.id, name: t.name, divisionId: t.divisionId }))}
        encounters={encounters.map((e) => ({
          id: e.id,
          label: `${e.divisionA.shortName} vs ${e.divisionB.shortName} · ${e.playerA} – ${e.playerB}`,
        }))}
      />
      <p className="mt-6 text-[12.5px] leading-5 text-tx3">
        Formatos de anotación compatibles: NAG numérico ($1…), glifos (!, ?, !!, ??, !?, ?!), comentarios con
        clasificaciones en español o inglés («Brillante», «Blunder», …) y evaluaciones <span className="font-mono">[%eval …]</span>{" "}
        (formato lichess y derivados). El PGN original se conserva íntegro, incluidas las variantes.
      </p>
    </PageContainer>
  )
}
