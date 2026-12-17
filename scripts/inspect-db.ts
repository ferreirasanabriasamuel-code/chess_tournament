// Inspección del estado real de la base de datos: clasificaciones en
// Game.moves (JSON) vs NotableMove (tabla) vs lo que vería el GameViewer.
import { PrismaClient } from "@prisma/client";
import { join } from "node:path";
import { createRequire } from "node:module";

const require = createRequire(join(__dirname, "..", "chess-tournament", "package.json"));

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Falta DATABASE_URL");
  const adapter = new (require("@prisma/client").PrismaClient)({ datasources: { db: { url } } } as never) as PrismaClient;
  const games = await adapter.game.findMany({
    select: {
      id: true, white: true, black: true, isDemo: true, plyCount: true, hasEvals: true,
      moves: true, notableMoves: { select: { ply: true, san: true, classification: true } },
    },
    orderBy: { id: "asc" },
  });
  console.log(`Partidas: ${games.length}`);
  for (const g of games) {
    const data = JSON.parse(g.moves) as { moves: Array<{ ply: number; san: string; color: string; classification?: string; sanGlyph?: string; nags?: number[]; comment?: string; evalText?: string }> };
    const inJson = data.moves.filter((m) => m.classification);
    const inTable = g.notableMoves;
    const match = inJson.length === inTable.length && inJson.every((m, i) => inTable[i]?.ply === m.ply && inTable[i]?.classification === m.classification);
    console.log(`  #${g.id} [${g.isDemo ? "demo" : "real "}] ${g.white} vs ${g.black} — plies:${g.plyCount} hasEvals:${g.hasEvals}`);
    console.log(`      moves JSON con clasificación: ${inJson.length} | NotableMove: ${inTable.length} | ¿coinciden?: ${match}`);
    if (inJson.length > 0) {
      console.log(`      ejemplo: ${inJson.slice(0, 4).map((m) => `${m.ply}${m.color === "white" ? "." : "..."}${m.san}→${m.classification}`).join("  ")}`);
    }
    const glyphs = data.moves.filter((m) => m.sanGlyph || (m.nags && m.nags.length > 0));
    if (glyphs.length > 0) console.log(`      anotaciones PGN (glifo/NAG): ${glyphs.length}`);
    const evals = data.moves.filter((m) => m.evalText);
    if (evals.length > 0) console.log(`      con eval: ${evals.length}`);
  }
  await adapter.$disconnect();
}

main().catch((e) => { console.error(e); process.exit(1); });
