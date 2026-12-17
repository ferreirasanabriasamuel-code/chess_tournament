import Link from "next/link";
import { Card, CompactLink, EmptyState, PageContainer, PortalCard } from "@/components/ui";
import { getHomeStats, getMatchupsOverview, getRecentGames } from "@/lib/queries";
import { formatDate, resultShort } from "@/lib/format";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

// Iconos de línea (mismo lenguaje que la barra lateral, ver DESIGN.md §Iconografía)
const icon = {
  size: 22,
  attrs: {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.7,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  },
};

const TrophyIcon = () => (
  <svg width={icon.size} height={icon.size} {...icon.attrs}>
    <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z" />
    <path d="M7 6H4a2 2 0 0 0 2 4h1M17 6h3a2 2 0 0 1-2 4h-1" />
  </svg>
);

const SwordsIcon = () => (
  <svg width={icon.size} height={icon.size} {...icon.attrs}>
    <path d="M4 4l7 7M4 4v3M4 4h3M20 4l-7 7M20 4v3M20 4h-3" />
    <path d="M11 11l-4 4 2 2 4-4M13 11l4 4-2 2-4-4" />
    <path d="M6 18l-2 2M18 18l2 2" />
  </svg>
);

const smallIcon = {
  size: 16,
  attrs: {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.7,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  },
};

const GamesIcon = () => (
  <svg width={smallIcon.size} height={smallIcon.size} {...smallIcon.attrs}>
    <rect x="3" y="3" width="18" height="18" rx="2" />
    <path d="M3 9h18M3 15h18M9 3v18M15 3v18" strokeWidth="1.2" />
  </svg>
);

const SparkleIcon = () => (
  <svg width={smallIcon.size} height={smallIcon.size} {...smallIcon.attrs}>
    <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" />
  </svg>
);

const AlertIcon = () => (
  <svg width={smallIcon.size} height={smallIcon.size} {...smallIcon.attrs}>
    <path d="M12 4 2.5 20h19L12 4Z" />
    <path d="M12 10v4M12 17.5v.5" />
  </svg>
);

// Caballo de ajedrez minimalista (línea, estilo Lucide ISC), mismo icono que
// el acceso a «Aperturas» de la barra lateral y el botón flotante de Chesserly.
const KnightIcon = () => (
  <svg width={smallIcon.size} height={smallIcon.size} {...smallIcon.attrs}>
    <path d="M5 20a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v1a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1z" />
    <path d="M16.5 18c1-2 2.5-5 2.5-9a7 7 0 0 0-7-7H6.635a1 1 0 0 0-.768 1.64L7 5l-2.32 5.802a2 2 0 0 0 .95 2.526l2.87 1.456" />
    <path d="m15 5 1.425-1.425" />
    <path d="m17 8 1.53-1.53" />
    <path d="M9.713 12.185 7 18" />
  </svg>
);

/** Estadística discreta en línea (no compite con los bloques principales). */
function HomeStat({ value, label }: { value: number | string; label: string }) {
  return (
    <div className="flex items-baseline gap-2">
      <span className="font-mono text-[16px] font-semibold leading-6 text-tx2">{value}</span>
      <span className="text-[11px] uppercase tracking-[0.06em] text-tx3">{label}</span>
    </div>
  );
}

export default async function HomePage() {
  const [stats, recent, matchups, champions] = await Promise.all([
    getHomeStats(),
    getRecentGames(6),
    getMatchupsOverview(),
    prisma.tournament.findMany({
      where: { champion: { not: null } },
      orderBy: [{ sortDate: "desc" }],
      take: 5,
      include: { division: { select: { shortName: true } } },
    }),
  ]);

  return (
    <PageContainer>
      {/* Dos apartados principales: las puertas de entrada de la plataforma */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <PortalCard
          href="/categorias"
          icon={<TrophyIcon />}
          title="Torneos por categoría"
          description="Las 4 Categorías y sus 8 secciones, con su historial completo de torneos, campeones y partidas finales."
        />
        <PortalCard
          href="/enfrentamientos"
          icon={<SwordsIcon />}
          title="Enfrentamientos entre divisiones"
          description="1A vs 1B, 2A vs 2B, 3A vs 3B y 4A vs 4B: historial de cada duelo y contador de victorias."
        />
      </div>

      {/* Opciones secundarias compactas */}
      <div className="mt-4 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <CompactLink href="/partidas" icon={<GamesIcon />} label="Partidas" meta={stats.games} />
        <CompactLink href="/jugadas/brillantes" icon={<SparkleIcon />} label="Brillantes" />
        <CompactLink href="/jugadas/errores" icon={<AlertIcon />} label="Errores" />
        <CompactLink href="/jugadas/aperturas" icon={<KnightIcon />} label="Aperturas" />
      </div>

      {/* Números reales de la base de datos, con protagonismo reducido */}
      <div className="mt-4 flex flex-wrap items-center gap-x-7 gap-y-2 rounded-[10px] border border-line bg-bg2/60 px-4 py-3">
        <HomeStat value={stats.games} label="partidas" />
        <HomeStat value={stats.tournaments} label="torneos" />
        <HomeStat value={stats.brilliants} label="brillantes" />
        <HomeStat value={stats.encounters} label="enfrentamientos" />
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* Últimas partidas */}
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[16px] font-semibold text-tx1">Últimas partidas</h2>
            <Link href="/partidas" className="text-[13px] font-medium text-tx2 hover:text-accenthi">
              Ver todas
            </Link>
          </div>
          {recent.length === 0 ? (
            <EmptyState title="Aún no hay partidas almacenadas" />
          ) : (
            <ul className="flex flex-col gap-2">
              {recent.map((g) => (
                <li key={g.id}>
                  <Link
                    href={`/partidas/${g.id}`}
                    className="flex items-center justify-between gap-3 rounded-lg border border-line bg-bg2 px-4 py-3 transition-colors hover:border-accent/50"
                  >
                    <span className="min-w-0 flex-1 truncate text-[13.5px] text-tx1">
                      <span className="font-medium">{g.white}</span>
                      <span className="mx-1.5 text-tx3">vs</span>
                      <span className="font-medium">{g.black}</span>
                    </span>
                    <span className="shrink-0 font-mono text-[12.5px] text-tx2">{resultShort(g.result)}</span>
                    <span className="hidden shrink-0 text-[12px] text-tx3 sm:block">{formatDate(g.date)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Columna derecha: contadores de enfrentamientos + campeones */}
        <div className="flex flex-col gap-6">
          <section>
            <h2 className="mb-3 text-[16px] font-semibold text-tx1">Enfrentamientos</h2>
            <Card>
              <ul className="flex flex-col divide-y divide-line">
                {matchups.map((m) => (
                  <li key={m.slug} className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
                    <Link href={`/enfrentamientos/${m.slug}`} className="text-[13.5px] font-medium text-tx1 hover:text-accenthi">
                      {m.label}
                    </Link>
                    <span className="font-mono text-[12.5px] text-tx2">
                      {m.counters.winsA}–{m.counters.draws}–{m.counters.winsB}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          </section>

          <section>
            <h2 className="mb-3 text-[16px] font-semibold text-tx1">Campeones recientes</h2>
            {champions.length === 0 ? (
              <Card>
                <p className="text-[13px] text-tx3">Todavía no hay campeones registrados.</p>
              </Card>
            ) : (
              <ul className="flex flex-col gap-2">
                {champions.map((t) => (
                  <li key={t.id}>
                    <Link
                      href={`/torneos/${t.id}`}
                      className="flex items-center justify-between gap-3 rounded-lg border border-line bg-bg2 px-4 py-3 transition-colors hover:border-accent/50"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5 truncate text-[13.5px] font-medium text-tx1">
                          <span className="truncate">{t.champion}</span>
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#D9A521" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-label="Campeón" role="img">
                            <path d="M3 8l4 4 5-7 5 7 4-4v9H3V8Z" />
                          </svg>
                        </span>
                        <span className="mt-0.5 block truncate text-[12px] text-tx3">{t.name}</span>
                      </span>
                      <span className="shrink-0 font-mono text-[11.5px] text-tx3">{t.division.shortName}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </PageContainer>
  );
}
