import Link from "next/link";
import { Breadcrumbs, EmptyState, PageContainer, PageTitle } from "@/components/ui";
import { NotableMoveCard } from "@/components/NotableMoveCard";
import { prisma } from "@/lib/prisma";
import { ERROR_CLASSIFICATIONS, CLASSIFICATIONS } from "@/lib/pgn/classifications";
import { JSONparseMoves } from "../shared";

export const dynamic = "force-dynamic";
export const metadata = { title: "Errores determinantes" };

const FILTERS: { key: string | null; label: string }[] = [
  { key: null, label: "Todos" },
  { key: "inaccuracy", label: "Imprecisión" },
  { key: "mistake", label: "Error" },
  { key: "miss", label: "Fallo" },
  { key: "blunder", label: "Error garrafal" },
]

export default async function ErrorsPage({
  searchParams,
}: {
  searchParams: Promise<{ tipo?: string }>
}) {
  const { tipo } = await searchParams
  const validType = tipo && ERROR_CLASSIFICATIONS.includes(tipo as never) ? tipo : null

  const rows = await prisma.notableMove.findMany({
    where: validType
      ? { classification: validType }
      : { classification: { in: ERROR_CLASSIFICATIONS } },
    orderBy: [{ game: { sortDate: "desc" } }, { ply: "asc" }],
    take: 100,
    include: {
      game: {
        select: {
          id: true,
          white: true,
          black: true,
          date: true,
          event: true,
          isDemo: true,
          moves: true,
          tournament: { select: { id: true, name: true } },
          division: { select: { code: true, shortName: true, name: true } },
        },
      },
    },
  })

  const cards = rows
    .map((r) => {
      const mv = JSONparseMoves(r.game.moves).find((m) => m.ply === r.ply)
      if (!mv) return null
      const { moves: _moves, ...game } = r.game
      return { data: { ...r, game: game as never }, from: mv.from, to: mv.to }
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)

  const counts = await Promise.all(
    ERROR_CLASSIFICATIONS.map(async (key) => ({
      key,
      count: await prisma.notableMove.count({ where: { classification: key } }),
    }))
  )

  return (
    <PageContainer>
      <Breadcrumbs
        items={[{ label: "Inicio", href: "/" }, { label: "Jugadas destacadas" }, { label: "Errores" }]}
      />
      <PageTitle title="Errores determinantes" subtitle="Según las anotaciones de los PGN." />

      {/* Filtro por tipo */}
      <div className="mb-5 flex flex-wrap items-center gap-2">
        {FILTERS.map((f) => {
          const active = validType === f.key
          const count = f.key ? counts.find((c) => c.key === f.key)?.count ?? 0 : counts.reduce((s, c) => s + c.count, 0)
          return (
            <Link
              key={f.label}
              href={f.key ? `/jugadas/errores?tipo=${f.key}` : "/jugadas/errores"}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-[12.5px] font-medium transition-colors ${
                active
                  ? "border-accent/60 bg-accentdim text-tx1"
                  : "border-linest bg-bg3 text-tx2 hover:border-accent/40 hover:text-tx1"
              }`}
            >
              {f.key ? (
                <span
                  aria-hidden="true"
                  className="h-[7px] w-[7px] rounded-full"
                  style={{ backgroundColor: CLASSIFICATIONS[f.key as keyof typeof CLASSIFICATIONS].color }}
                />
              ) : null}
              {f.label}
              <span className="font-mono text-[11px] text-tx3">{count}</span>
            </Link>
          )
        })}
      </div>

      {cards.length === 0 ? (
        <EmptyState
          title="No hay errores registrados con este filtro"
          hint="Se detectan a partir de las anotaciones de los PGN importados."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map(({ data, from, to }) => (
            <NotableMoveCard key={data.id} move={data} from={from} to={to} />
          ))}
        </div>
      )}
    </PageContainer>
  )
}
