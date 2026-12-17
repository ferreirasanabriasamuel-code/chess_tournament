import Link from "next/link";
import { Breadcrumbs, PageContainer, PageTitle, Table, Td, Th } from "@/components/ui";
import { DeleteButton } from "@/components/AdminActions";
import { prisma } from "@/lib/prisma";
import { formatDate, resultShort } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata = { title: "Partidas · Admin" };

const ANALYSIS_LABEL: Record<string, string> = {
  none: "Sin analizar",
  pending: "En cola",
  in_progress: "Analizando…",
  analyzed: "Analizada",
  incomplete: "Incompleto",
  failed: "Fallido",
}

const ANALYSIS_COLOR: Record<string, string> = {
  none: "var(--color-tx3)",
  pending: "#D9B44A",
  in_progress: "#5C7CFA",
  analyzed: "#8BC34A",
  incomplete: "#D9B44A",
  failed: "#E5484D",
}

export default async function AdminGamesPage() {
  const games = await prisma.game.findMany({
    orderBy: [{ id: "desc" }],
    include: {
      division: { select: { shortName: true } },
      tournament: { select: { id: true, name: true } },
      _count: { select: { notableMoves: true } },
    },
  })

  return (
    <PageContainer>
      <Breadcrumbs items={[{ label: "Admin", href: "/admin" }, { label: "Partidas" }]} />
      <PageTitle
        title="Partidas"
        subtitle="Consulta, edita o elimina las partidas almacenadas. Para añadir nuevas, importa un PGN."
        actions={
          <Link
            href="/admin/partidas/importar"
            className="inline-flex h-[34px] items-center rounded-lg bg-accent px-3.5 text-[13.5px] font-semibold text-[#10130B] transition-colors hover:bg-accenthi"
          >
            Importar PGN
          </Link>
        }
      />
      {games.length === 0 ? (
        <div className="rounded-[10px] border border-dashed border-line px-6 py-10 text-center">
          <p className="text-sm text-tx2">No hay partidas almacenadas todavía.</p>
        </div>
      ) : (
        <Table>
          <thead>
            <tr>
              <Th className="w-14">#</Th>
              <Th>Blancas</Th>
              <Th>Negras</Th>
              <Th className="w-20">Result.</Th>
              <Th className="w-28">Fecha</Th>
              <Th className="w-28">Análisis</Th>
              <Th className="w-24">Clasific.</Th>
              <Th className="w-32">Contexto</Th>
              <Th className="w-52"></Th>
            </tr>
          </thead>
          <tbody>
            {games.map((g) => (
              <tr key={g.id} className="transition-colors hover:bg-white/[0.03]">
                <Td className="font-mono text-[12px] text-tx3">{g.id}</Td>
                <Td className="font-medium">{g.white}</Td>
                <Td className="font-medium">{g.black}</Td>
                <Td className="font-mono text-[12px] text-tx2">{resultShort(g.result)}</Td>
                <Td className="text-[12.5px] text-tx2">{formatDate(g.date)}</Td>
                <Td>
                  <span
                    className="inline-flex items-center gap-1.5 text-[12px] font-medium"
                    style={{ color: ANALYSIS_COLOR[g.analysisStatus] ?? "var(--color-tx3)" }}
                    title={g.analysisEngine ? `${g.analysisEngine} · profundidad ${g.analysisDepth ?? "—"}` : undefined}
                  >
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: ANALYSIS_COLOR[g.analysisStatus] ?? "var(--color-tx3)" }}
                    />
                    {ANALYSIS_LABEL[g.analysisStatus] ?? g.analysisStatus}
                  </span>
                </Td>
                <Td className="font-mono text-[12.5px] text-tx2">{g._count.notableMoves}</Td>
                <Td className="text-[12px] text-tx2">
                  {g.division ? <span className="mr-1.5 font-mono text-tx3">{g.division.shortName}</span> : null}
                  {g.tournament ? <span className="block max-w-[140px] truncate">{g.tournament.name}</span> : null}
                </Td>
                <Td>
                  <div className="flex items-center gap-1.5">
                    <Link
                      href={`/partidas/${g.id}`}
                      className="rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium text-tx2 hover:bg-white/[0.06] hover:text-tx1"
                    >
                      Ver
                    </Link>
                    <Link
                      href={`/admin/partidas/${g.id}`}
                      className="rounded-lg border border-linest bg-bg3 px-2.5 py-1.5 text-[12.5px] font-semibold text-tx1 transition-colors hover:border-accent"
                    >
                      Editar
                    </Link>
                    <DeleteButton
                      url={`/api/admin/games/${g.id}`}
                      confirmText={`¿Eliminar la partida ${g.white} vs ${g.black}? Se borrarán también sus jugadas destacadas. Esta acción no se puede deshacer.`}
                      label="Borrar"
                    />
                  </div>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </PageContainer>
  )
}
