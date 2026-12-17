import Link from "next/link";
import {
  Breadcrumbs,
  DemoBadge,
  EmptyState,
  PageContainer,
  PageTitle,
  Table,
  Td,
  Th,
} from "@/components/ui";
import { getGamesList } from "@/lib/queries";
import { formatDate, resultShort } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata = { title: "Partidas" };

export default async function GamesPage({
  searchParams,
}: {
  searchParams: Promise<{ eco?: string; division?: string }>;
}) {
  const params = await searchParams;
  const games = await getGamesList({ divisionCode: params.division, eco: params.eco });

  return (
    <PageContainer>
      <Breadcrumbs items={[{ label: "Inicio", href: "/" }, { label: "Partidas" }]} />
      <PageTitle
        title="Partidas"
        subtitle={params.eco ? `Filtrado por apertura ${params.eco}` : undefined}
      />
      {games.length === 0 ? (
        <EmptyState
          title="No hay partidas que coincidan"
          hint="Se importan desde el panel con PGN analizados."
        />
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Blancas</Th>
              <Th>Negras</Th>
              <Th className="w-20">Resultado</Th>
              <Th className="w-32">Fecha</Th>
              <Th className="w-28">Apertura</Th>
              <Th className="w-44">Contexto</Th>
            </tr>
          </thead>
          <tbody>
            {games.map((g) => (
              <tr key={g.id} className="group transition-colors hover:bg-white/[0.03]">
                <Td>
                  <Link href={`/partidas/${g.id}`} className="font-medium text-tx1 group-hover:text-accenthi">
                    {g.white}
                  </Link>
                </Td>
                <Td>
                  <Link href={`/partidas/${g.id}`} className="font-medium text-tx1 group-hover:text-accenthi">
                    {g.black}
                  </Link>
                </Td>
                <Td className="font-mono text-[12.5px] text-tx2">{resultShort(g.result)}</Td>
                <Td className="text-[12.5px] text-tx2">{formatDate(g.date)}</Td>
                <Td className="text-[12.5px] text-tx2">
                  {g.eco ? <span className="font-mono text-tx3">{g.eco}</span> : "—"}
                </Td>
                <Td className="text-[12.5px] text-tx2">
                  <span className="flex items-center gap-1.5">
                    {g.isDemo ? <DemoBadge /> : null}
                    {g.division ? <span className="font-mono text-tx3">{g.division.shortName}</span> : null}
                    {g.tournament ? (
                      <Link href={`/torneos/${g.tournament.id}`} className="max-w-[130px] truncate hover:text-accenthi">
                        {g.tournament.name}
                      </Link>
                    ) : null}
                  </span>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      {params.eco ? (
        <p className="mt-4">
          <Link href="/partidas" className="text-[13px] font-medium text-tx2 hover:text-accenthi">
            ← Quitar filtro de apertura
          </Link>
        </p>
      ) : null}
    </PageContainer>
  )
}
