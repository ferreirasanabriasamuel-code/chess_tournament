import { Breadcrumbs, CardLink, PageContainer, PageTitle } from "@/components/ui";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const metadata = { title: "Categorías" };

export default async function CategoriesPage() {
  const divisions = await prisma.division.findMany({
    orderBy: { sortOrder: "asc" },
    include: {
      _count: { select: { tournaments: true, games: true } },
      tournaments: {
        orderBy: [{ sortDate: "desc" }],
        take: 1,
        select: { champion: true, name: true },
      },
    },
  })

  return (
    <PageContainer>
      <Breadcrumbs items={[{ label: "Inicio", href: "/" }, { label: "Categorías" }]} />
      <PageTitle
        title="Torneos por categoría"
        subtitle="La Categoría 1 es el nivel más alto; la 4, principiante."
      />
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {divisions.map((d) => (
          <CardLink key={d.code} href={`/categorias/${d.code}`}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="flex items-center gap-2 text-[15px] font-semibold text-tx1">
                  <span className="rounded-md border border-linest bg-bg3 px-1.5 py-0.5 font-mono text-[12px] text-tx2">
                    {d.shortName}
                  </span>
                  {d.name}
                </p>
                {d.description ? <p className="mt-1.5 text-[13px] leading-5 text-tx2">{d.description}</p> : null}
                <div className="mt-3 flex items-center gap-4">
                  <span className="text-[12px] text-tx3">
                    <span className="font-mono text-tx2">{d._count.tournaments}</span> torneos
                  </span>
                  <span className="text-[12px] text-tx3">
                    <span className="font-mono text-tx2">{d._count.games}</span> partidas
                  </span>
                  {d.tournaments[0]?.champion ? (
                    <span className="truncate text-[12px] text-tx3">
                      Último campeón: <span className="text-tx2">{d.tournaments[0].champion}</span>
                    </span>
                  ) : null}
                </div>
              </div>
              {d.divisionLetter === "A" && d.categoryNumber === 1 ? (
                <span className="shrink-0 text-[10.5px] font-semibold uppercase tracking-wide text-amber">Élite</span>
              ) : null}
            </div>
          </CardLink>
        ))}
      </div>
    </PageContainer>
  )
}
