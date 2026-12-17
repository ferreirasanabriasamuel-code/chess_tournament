import Link from "next/link";
import { Card, Label, PageContainer, PageTitle } from "@/components/ui";
import { prisma } from "@/lib/prisma";
import { formatDate, resultShort } from "@/lib/format";
import { DemoPurgeButton, PasswordForm } from "@/components/AdminActions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Panel de administración" };

export default async function AdminDashboard() {
  const [games, tournaments, encounters, brilliants, demoCount, recent] = await Promise.all([
    prisma.game.count(),
    prisma.tournament.count(),
    prisma.encounter.count(),
    prisma.notableMove.count({ where: { classification: "brilliant" } }),
    prisma.game.count({ where: { isDemo: true } }),
    prisma.game.findMany({ orderBy: { createdAt: "desc" }, take: 6, include: { division: true } }),
  ])

  const stats = [
    { value: games, label: "Partidas" },
    { value: tournaments, label: "Torneos" },
    { value: encounters, label: "Enfrentamientos" },
    { value: brilliants, label: "Jugadas brillantes" },
  ]

  return (
    <PageContainer>
      <PageTitle
        title="Panel de administración"
        subtitle="Gestiona torneos, enfrentamientos y partidas. Las jugadas destacadas y aperturas se alimentan automáticamente de los PGN importados."
        actions={
          <Link
            href="/admin/partidas/importar"
            className="inline-flex h-[34px] items-center rounded-lg bg-accent px-3.5 text-[13.5px] font-semibold text-[#10130B] transition-colors hover:bg-accenthi"
          >
            Importar PGN
          </Link>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label} className="!p-4">
            <p className="font-mono text-[22px] font-semibold leading-7 text-tx1">{s.value}</p>
            <Label className="mt-0.5">{s.label}</Label>
          </Card>
        ))}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        {/* Últimas partidas */}
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[16px] font-semibold text-tx1">Últimas partidas importadas</h2>
            <Link href="/admin/partidas" className="text-[13px] font-medium text-tx2 hover:text-accenthi">
              Gestionar todas
            </Link>
          </div>
          {recent.length === 0 ? (
            <Card>
              <p className="text-[13px] text-tx3">
                Todavía no hay partidas. Empieza importando un PGN analizado.
              </p>
            </Card>
          ) : (
            <ul className="flex flex-col gap-2">
              {recent.map((g) => (
                <li key={g.id} className="flex items-center justify-between gap-3 rounded-lg border border-line bg-bg2 px-4 py-2.5">
                  <Link href={`/admin/partidas/${g.id}`} className="min-w-0 flex-1 truncate text-[13.5px] text-tx1 hover:text-accenthi">
                    {g.white} <span className="text-tx3">vs</span> {g.black}
                  </Link>
                  <span className="shrink-0 font-mono text-[12px] text-tx2">{resultShort(g.result)}</span>
                  <span className="hidden shrink-0 text-[12px] text-tx3 sm:block">{formatDate(g.date)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Herramientas */}
        <div className="flex flex-col gap-4">
          <section>
            <h2 className="mb-3 text-[16px] font-semibold text-tx1">Datos de demostración</h2>
            <Card>
              <p className="text-[13px] leading-5 text-tx2">
                {demoCount > 0
                  ? `Hay ${demoCount} partida(s) de demostración marcadas como DEMO. Puedes eliminarlas todas para dejar la plataforma lista con datos reales.`
                  : "No hay datos de demostración en la base de datos."}
              </p>
              {demoCount > 0 ? <DemoPurgeButton /> : null}
            </Card>
          </section>
          <section>
            <h2 className="mb-3 text-[16px] font-semibold text-tx1">Seguridad</h2>
            <PasswordForm />
          </section>
        </div>
      </div>
    </PageContainer>
  )
}
