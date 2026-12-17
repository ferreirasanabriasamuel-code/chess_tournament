// Verificación rápida del estado de la base de datos local.
// Los módulos de node se resuelven desde chess-tournament (el proyecto con
// package.json), aunque este script viva en la raíz del repositorio.
import { join } from "node:path";
import { createRequire } from "node:module";

const requireFromProject = createRequire(join(__dirname, "..", "chess-tournament", "package.json"));
const { PrismaClient } = requireFromProject("@prisma/client") as typeof import("@prisma/client");

const prisma = new PrismaClient();

async function main() {
  const [games, notable, divisions, tournaments, encounters, demoGames, demoTournaments, demoEncounters] = await Promise.all([
    prisma.game.count(),
    prisma.notableMove.count(),
    prisma.division.count(),
    prisma.tournament.count(),
    prisma.encounter.count(),
    prisma.game.count({ where: { isDemo: true } }),
    prisma.tournament.count({ where: { isDemo: true } }),
    prisma.encounter.count({ where: { isDemo: true } }),
  ]);
  console.log(
    "partidas:", games,
    "| jugadas destacadas:", notable,
    "| divisiones:", divisions,
    "| torneos:", tournaments,
    "| enfrentamientos:", encounters
  );
  console.log(
    "registros DEMO restantes:",
    demoGames, "partidas /", demoTournaments, "torneos /", demoEncounters, "enfrentamientos"
  );

  const titles = await prisma.game.findMany({
    select: { id: true, white: true, black: true, result: true, plyCount: true, isDemo: true },
    orderBy: { id: "asc" },
    take: 10,
  });
  for (const g of titles) {
    console.log(`  #${g.id} [${g.isDemo ? "demo" : "real"}] ${g.white} vs ${g.black} — ${g.result} (${g.plyCount} medias jugadas)`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
