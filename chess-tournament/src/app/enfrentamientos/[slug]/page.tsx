import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Breadcrumbs,
  Card,
  DemoBadge,
  EmptyState,
  Label,
  Notice,
  PageContainer,
  PageTitle,
} from "@/components/ui";
import { getMatchupBySlug, getMatchupCounters } from "@/lib/queries";
import { prisma } from "@/lib/prisma";
import { divisionShort, formatDate, resultShort } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function MatchupPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const matchup = await getMatchupBySlug(slug)
  if (!matchup) notFound()

  const [divisionA, divisionB] = await Promise.all([
    prisma.division.findUnique({ where: { code: matchup.codeA } }),
    prisma.division.findUnique({ where: { code: matchup.codeB } }),
  ])
  if (!divisionA || !divisionB) notFound()

  const [counters, encounters] = await Promise.all([
    getMatchupCounters(divisionA.id, divisionB.id),
    prisma.encounter.findMany({
      where: { divisionAId: divisionA.id, divisionBId: divisionB.id },
      orderBy: [{ sortDate: "desc" }, { id: "desc" }],
      include: { game: { select: { id: true, white: true, black: true, result: true } } },
    }),
  ])

  const shortA = divisionShort(divisionA.code)
  const shortB = divisionShort(divisionB.code)

  const resultBadge = (result: string | null) => {
    if (result === "A") return { text: `Ganó ${shortA}`, cls: "text-accenthi border-accent/40 bg-accentdim" }
    if (result === "B") return { text: `Ganó ${shortB}`, cls: "text-accenthi border-accent/40 bg-accentdim" }
    if (result === "DRAW") return { text: "Empate", cls: "text-tx2 border-linest bg-bg3" }
    return { text: "Pendiente", cls: "text-tx3 border-line bg-bg2" }
  }

  return (
    <PageContainer>
      <Breadcrumbs
        items={[
          { label: "Inicio", href: "/" },
          { label: "Enfrentamientos", href: "/enfrentamientos" },
          { label: `${shortA} vs ${shortB}` },
        ]}
      />
      <PageTitle
        title={`${divisionA.name} vs ${divisionB.name}`}
        subtitle={`Duelo directo ${shortA} vs ${shortB}: historial y victorias.`}
      />

      {/* Contadores históricos */}
      <Card className="!p-5">
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-lg border border-line bg-bg3 px-3 py-3 text-center">
            <p className="font-mono text-[26px] font-semibold leading-8 text-tx1">{counters.winsA}</p>
            <Label>Victorias {shortA}</Label>
          </div>
          <div className="rounded-lg border border-line bg-bg3 px-3 py-3 text-center">
            <p className="font-mono text-[26px] font-semibold leading-8 text-tx1">{counters.draws}</p>
            <Label>Empates</Label>
          </div>
          <div className="rounded-lg border border-line bg-bg3 px-3 py-3 text-center">
            <p className="font-mono text-[26px] font-semibold leading-8 text-tx1">{counters.winsB}</p>
            <Label>Victorias {shortB}</Label>
          </div>
        </div>
        <p className="mt-3 text-center text-[11.5px] text-tx3">
          Sobre {counters.total} resultado{counters.total === 1 ? "" : "s"} registrado{counters.total === 1 ? "" : "s"}.
        </p>
      </Card>

      {/* Historial cronológico */}
      <h2 className="mb-3 mt-8 text-[16px] font-semibold text-tx1">Historial</h2>
      {encounters.length === 0 ? (
        <EmptyState
          title="Aún no hay enfrentamientos entre estas divisiones"
          hint="Se registran desde el panel de administración."
        />
      ) : (
        <ul className="flex flex-col gap-2.5">
          {encounters.map((e) => {
            const badge = resultBadge(e.result)
            return (
              <li key={e.id} className="rounded-[10px] border border-line bg-bg2 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 text-[14px] font-medium text-tx1">
                      <span className="rounded border border-linest bg-bg3 px-1.5 py-0.5 font-mono text-[11px] text-tx2">{shortA}</span>
                      {e.playerA}
                      <span className="text-tx3">vs</span>
                      {e.playerB}
                      <span className="rounded border border-linest bg-bg3 px-1.5 py-0.5 font-mono text-[11px] text-tx2">{shortB}</span>
                      {e.isDemo ? <DemoBadge /> : null}
                    </p>
                    <p className="mt-1 text-[12.5px] text-tx3">{formatDate(e.date)}</p>
                  </div>
                  <span className={`shrink-0 rounded-md border px-2 py-1 text-[12px] font-semibold ${badge.cls}`}>
                    {badge.text}
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-line pt-3">
                  {e.game ? (
                    <Link
                      href={`/partidas/${e.game.id}`}
                      className="text-[13px] font-medium text-accent hover:text-accenthi"
                    >
                      Ver partida ({e.game.white} vs {e.game.black}, {resultShort(e.game.result)}) →
                    </Link>
                  ) : (
                    <span className="text-[12.5px] text-tx3">Sin partida asociada</span>
                  )}
                  {e.playerAColor === "black" ? (
                    <span className="text-[11.5px] text-tx3">({e.playerA} jugó con negras)</span>
                  ) : null}
                </div>
                {e.notes ? <p className="mt-2 text-[12.5px] leading-5 text-tx2">{e.notes}</p> : null}
              </li>
            )
          })}
        </ul>
      )}

      {encounters.some((e) => !e.result) ? (
        <div className="mt-4">
          <Notice kind="info">
            Algunos enfrentamientos no tienen resultado registrado y no se contabilizan en los contadores.
          </Notice>
        </div>
      ) : null}
    </PageContainer>
  )
}
