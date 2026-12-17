import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Breadcrumbs,
  Card,
  DemoBadge,
  EmptyState,
  Label,
  PageContainer,
  PageTitle,
  Table,
  Td,
  Th,
} from "@/components/ui";
import { prisma } from "@/lib/prisma";
import { formatDate, resultLabel } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function TournamentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const tournamentId = parseInt(id, 10)
  if (Number.isNaN(tournamentId)) notFound()

  const tournament = await prisma.tournament.findUnique({
    where: { id: tournamentId },
    include: {
      division: true,
      finalGame: { select: { id: true, white: true, black: true } },
      games: {
        orderBy: [{ sortDate: "desc" }, { id: "desc" }],
      },
    },
  })
  if (!tournament) notFound()

  const info: { label: string; value: React.ReactNode }[] = [
    { label: "División", value: tournament.division.name },
    { label: "Fecha", value: formatDate(tournament.date) },
    { label: "Finalistas", value: tournament.finalist1 && tournament.finalist2 ? `${tournament.finalist1} · ${tournament.finalist2}` : "—" },
    {
      label: "Campeón",
      value: tournament.champion ? (
        <span className="flex items-center gap-1.5 font-semibold text-tx1">
          {tournament.champion}
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#D9A521" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-label="Campeón" role="img">
            <path d="M3 8l4 4 5-7 5 7 4-4v9H3V8Z" />
          </svg>
        </span>
      ) : (
        "—"
      ),
    },
    { label: "Resultado", value: tournament.result ? resultLabel(tournament.result) : "—" },
  ]

  return (
    <PageContainer>
      <Breadcrumbs
        items={[
          { label: "Inicio", href: "/" },
          { label: "Categorías", href: "/categorias" },
          { label: tournament.division.name, href: `/categorias/${tournament.division.code}` },
          { label: tournament.name },
        ]}
      />
      <PageTitle
        title={
          <span className="flex flex-wrap items-center gap-3">
            {tournament.name}
            {tournament.isDemo ? <DemoBadge /> : null}
          </span>
        }
        subtitle={tournament.notes ?? undefined}
      />

      {/* Información general */}
      <Card>
        <dl className="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
          {info.map((row) => (
            <div key={row.label}>
              <dt>
                <Label>{row.label}</Label>
              </dt>
              <dd className="mt-1 text-[13.5px] leading-5 text-tx2">{row.value}</dd>
            </div>
          ))}
        </dl>
      </Card>

      {/* Partida final */}
      <h2 className="mb-3 mt-8 text-[16px] font-semibold text-tx1">Partida final</h2>
      {tournament.finalGame ? (
        <Link
          href={`/partidas/${tournament.finalGame.id}`}
          className="flex items-center justify-between gap-3 rounded-[10px] border border-accent/30 bg-accentdim px-4 py-3.5 transition-colors hover:border-accent/60"
        >
          <span className="min-w-0 text-[14px] font-medium text-tx1">
            {tournament.finalGame.white} <span className="text-tx3">vs</span> {tournament.finalGame.black}
          </span>
          <span className="shrink-0 text-[13px] font-semibold text-accenthi">Ver partida →</span>
        </Link>
      ) : (
        <EmptyState
          title="Sin partida final asociada"
          hint="Se asocia desde el panel de administración."
        />
      )}

      {/* Resto de partidas del torneo */}
      <h2 className="mb-3 mt-8 text-[16px] font-semibold text-tx1">
        Partidas del torneo <span className="ml-1 font-mono text-[13px] text-tx3">({tournament.games.length})</span>
      </h2>
      {tournament.games.length === 0 ? (
        <EmptyState title="Este torneo no tiene partidas registradas" />
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Blancas</Th>
              <Th>Negras</Th>
              <Th className="w-24">Resultado</Th>
              <Th className="w-32">Fecha</Th>
              <Th className="w-32">Apertura</Th>
              <Th className="w-24"></Th>
            </tr>
          </thead>
          <tbody>
            {tournament.games.map((g) => (
              <tr key={g.id} className="transition-colors hover:bg-white/[0.03]">
                <Td>
                  <Link href={`/partidas/${g.id}`} className="font-medium hover:text-accenthi">
                    {g.white}
                  </Link>
                </Td>
                <Td>
                  <Link href={`/partidas/${g.id}`} className="font-medium hover:text-accenthi">
                    {g.black}
                  </Link>
                </Td>
                <Td className="font-mono text-[12.5px] text-tx2">{tournament.result ?? g.result}</Td>
                <Td className="text-[12.5px] text-tx2">{formatDate(g.date)}</Td>
                <Td className="text-[12.5px] text-tx2">
                  {g.eco ? <span className="font-mono text-tx3">{g.eco}</span> : "—"}
                </Td>
                <Td>
                  <Link href={`/partidas/${g.id}`} className="text-[12.5px] font-medium text-accent hover:text-accenthi">
                    Ver →
                  </Link>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </PageContainer>
  )
}
