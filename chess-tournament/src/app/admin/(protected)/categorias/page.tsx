import { Breadcrumbs, Card, PageContainer, PageTitle } from "@/components/ui";
import { DivisionEditor } from "@/components/admin/DivisionEditor";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const metadata = { title: "Categorías · Admin" };

export default async function AdminDivisionsPage() {
  const divisions = await prisma.division.findMany({
    orderBy: { sortOrder: "asc" },
    include: { _count: { select: { tournaments: true, games: true } } },
  })

  return (
    <PageContainer>
      <Breadcrumbs items={[{ label: "Admin", href: "/admin" }, { label: "Categorías" }]} />
      <PageTitle
        title="Categorías y divisiones"
        subtitle="Las siete divisiones del sistema. Sus nombres vienen fijados por la estructura de la comunidad; aquí puedes ajustar la descripción de cada una."
      />
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {divisions.map((d) => (
          <Card key={d.id}>
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="flex items-center gap-2 text-[14.5px] font-semibold text-tx1">
                <span className="rounded-md border border-linest bg-bg3 px-1.5 py-0.5 font-mono text-[12px] text-tx2">
                  {d.shortName}
                </span>
                {d.name}
              </p>
            </div>
            <div className="mb-3 flex gap-4 text-[12px] text-tx3">
              <span>
                <span className="font-mono text-tx2">{d._count.tournaments}</span> torneos
              </span>
              <span>
                <span className="font-mono text-tx2">{d._count.games}</span> partidas
              </span>
            </div>
            <DivisionEditor id={d.id} description={d.description ?? ""} />
          </Card>
        ))}
      </div>
    </PageContainer>
  )
}
