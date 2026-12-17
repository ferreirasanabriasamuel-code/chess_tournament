import { notFound } from "next/navigation";
import {
  Breadcrumbs,
  Card,
  CardLink,
  DemoBadge,
  EmptyState,
  Label,
  PageContainer,
  PageTitle,
} from "@/components/ui";
import { prisma } from "@/lib/prisma";
import { formatDate, resultLabel } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function DivisionPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params
  const division = await prisma.division.findUnique({
    where: { code: code.toUpperCase() },
    include: {
      tournaments: {
        orderBy: [{ sortDate: "desc" }, { id: "desc" }],
        include: { finalGame: { select: { id: true } }, _count: { select: { games: true } } },
      },
      _count: { select: { games: true } },
    },
  })
  if (!division) notFound()

  return (
    <PageContainer>
      <Breadcrumbs items={[{ label: "Inicio", href: "/" }, { label: "Categorías", href: "/categorias" }, { label: division.name }]} />
      <PageTitle
        title={division.name}
        subtitle={
          division.description ??
          (division.categoryNumber === 1
            ? "Máximo nivel competitivo de la comunidad."
            : division.categoryNumber === 4
              ? "Nivel principiante de la comunidad."
              : `Nivel ${division.categoryNumber} de la comunidad.`)
        }
      />

      <div className="mb-6 flex gap-3">
        <Card className="!p-3">
          <p className="font-mono text-[18px] font-semibold text-tx1">{division.tournaments.length}</p>
          <Label>Torneos</Label>
        </Card>
        <Card className="!p-3">
          <p className="font-mono text-[18px] font-semibold text-tx1">{division._count.games}</p>
          <Label>Partidas</Label>
        </Card>
      </div>

      <h2 className="mb-3 text-[16px] font-semibold text-tx1">Historial de torneos</h2>
      {division.tournaments.length === 0 ? (
        <EmptyState
          title="Aún no hay torneos en esta división"
          hint="Los torneos se registran desde el panel de administración."
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {division.tournaments.map((t) => (
            <CardLink key={t.id} href={`/torneos/${t.id}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 text-[14.5px] font-semibold text-tx1">
                    <span className="truncate">{t.name}</span>
                    {t.isDemo ? <DemoBadge /> : null}
                  </p>
                  <p className="mt-1 text-[12.5px] text-tx3">{formatDate(t.date)}</p>
                </div>
                {t.finalGame ? (
                  <span className="shrink-0 rounded-md border border-linest bg-bg3 px-1.5 py-0.5 text-[11px] font-medium text-tx2">
                    Final disponible
                  </span>
                ) : null}
              </div>
              {t.champion || t.finalist1 || t.finalist2 ? (
                <div className="mt-3 border-t border-line pt-3 text-[13px] leading-5">
                  {t.champion ? (
                    <p className="text-tx2">
                      Campeón:{" "}
                      <span className="flex items-center gap-1.5 font-medium text-tx1">
                        {t.champion}
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#D9A521" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-label="Campeón" role="img">
                          <path d="M3 8l4 4 5-7 5 7 4-4v9H3V8Z" />
                        </svg>
                      </span>
                    </p>
                  ) : null}
                  {t.finalist1 && t.finalist2 ? (
                    <p className="text-tx2">
                      Finalistas: <span className="text-tx1">{t.finalist1}</span> · <span className="text-tx1">{t.finalist2}</span>
                    </p>
                  ) : null}
                  {t.result ? <p className="text-tx3">{resultLabel(t.result)}</p> : null}
                </div>
              ) : null}
            </CardLink>
          ))}
        </div>
      )}
    </PageContainer>
  )
}
