// Verificación rápida del estado de la base de datos local.
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const [games, moves, divisions, tournaments, encounters] = await Promise.all([
    prisma.game.count(),
    prisma.move.count(),
    prisma.division.count(),
    prisma.tournament.count(),
    prisma.encounter.count(),
  ]);
  console.log("games:", games, "| moves:", moves, "| divisions:", divisions, "| tournaments:", tournaments, "| encounters:", encounters);

  const withGlyph = await prisma.move.findMany({
    where: { OR: [{ sanGlyph: { not: null } }, { nags: { isEmpty: false } }] },
    select: { ply: true, san: true, sanGlyph: true, nags: true, gameId: true },
    take: 6,
  });
  console.log("moves con anotación (muestra):", JSON.stringify(withGlyph, null, 1));

  const demoGames = await prisma.game.count({ where: { isDemo: true } });
  console.log("games marcadas DEMO:", demoGames);

  const titles = await prisma.game.findMany({ select: { id: true, title: true }, take: 8 });
  console.log("games:", JSON.stringify(titles));
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
