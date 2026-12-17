import { Breadcrumbs, CardLink, EmptyState, Label, PageContainer, PageTitle } from "@/components/ui";
import { getMatchupsOverview } from "@/lib/queries";
import { divisionShort } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata = { title: "Enfrentamientos" };

export default async function MatchupsPage() {
  const matchups = await getMatchupsOverview()

  return (
    <PageContainer>
      <Breadcrumbs items={[{ label: "Inicio", href: "/" }, { label: "Enfrentamientos" }]} />
      <PageTitle
        title="Enfrentamientos entre divisiones"
        subtitle="Historial y contador de victorias de cada duelo."
      />

      {matchups.length === 0 ? (
        <EmptyState title="Sin enfrentamientos registrados todavía" />
      ) : (
        <div className="flex flex-col gap-4">
          {matchups.map((m) => (
            <CardLink key={m.slug} href={`/enfrentamientos/${m.slug}`} className="!p-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex min-w-0 items-center gap-3">
                  <p className="text-[16px] font-semibold text-tx1">{m.label}</p>
                  <span className="text-[12.5px] text-tx3">{m.counters.total} encuentro{m.counters.total === 1 ? "" : "s"}</span>
                </div>
                <span className="text-[12.5px] font-medium text-accent group-hover:text-accenthi">Ver historial →</span>
              </div>

              {/* Contadores históricos */}
              <div className="mt-4 grid grid-cols-3 gap-3">
                <div className="rounded-lg border border-line bg-bg3 px-3 py-2.5 text-center">
                  <p className="font-mono text-[22px] font-semibold leading-7 text-tx1">{m.counters.winsA}</p>
                  <Label className="!text-[10.5px]">Victorias {divisionShort(m.divisionA.code)}</Label>
                </div>
                <div className="rounded-lg border border-line bg-bg3 px-3 py-2.5 text-center">
                  <p className="font-mono text-[22px] font-semibold leading-7 text-tx1">{m.counters.draws}</p>
                  <Label className="!text-[10.5px]">Empates</Label>
                </div>
                <div className="rounded-lg border border-line bg-bg3 px-3 py-2.5 text-center">
                  <p className="font-mono text-[22px] font-semibold leading-7 text-tx1">{m.counters.winsB}</p>
                  <Label className="!text-[10.5px]">Victorias {divisionShort(m.divisionB.code)}</Label>
                </div>
              </div>
            </CardLink>
          ))}
        </div>
      )}
    </PageContainer>
  )
}
