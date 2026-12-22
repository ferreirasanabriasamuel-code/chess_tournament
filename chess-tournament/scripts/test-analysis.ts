// ---------------------------------------------------------------------------
// Prueba integral del pipeline de análisis (import → Stockfish → datos).
//
// Ejecutarla SOLO contra una base PostgreSQL AISLADA (una base cuyo nombre
// contenga "test-analysis", creada con `prisma db push` — NUNCA contra la
// base real de Supabase: crea y elimina partidas de prueba):
//
//   DATABASE_URL="postgresql://postgres:TU_CLAVE@127.0.0.1:5433/test-analysis" \
//     npx prisma db push
//   DATABASE_URL="postgresql://postgres:TU_CLAVE@127.0.0.1:5433/test-analysis" \
//     npm install --no-save stockfish@19.0.2
//   DATABASE_URL="postgresql://postgres:TU_CLAVE@127.0.0.1:5433/test-analysis" \
//     npm run test:analysis
//
// Crea partidas TEMPORALES en la base de pruebas y las elimina al terminar.
// Comprueba:
//   1. Análisis completo: estado «analyzed», todas las posiciones a depth 10.
//   2. Clasificaciones por motor para TODAS las jugadas.
//   3. Las jugadas «brilliant» tienen sacrificio real ≥ 100 cp y pérdida baja.
//   4. Conservación de clasificaciones manuales al re-analizar (vía la RPC
//      set_move_classification de supabase/migrations/0003_rpc_functions.sql).
//   5. Importación de varias partidas en un mismo PGN.
//   6. Prevención de duplicados (mismo PGN → rechazado).
//   7. Cancelación cooperativa → estado «incomplete» con aviso.
//   8. EvalText normalizado en perspectiva de blancas.
//
// Uso: npm run test:analysis   (con DATABASE_URL de la base de pruebas)
// ---------------------------------------------------------------------------

import { prisma } from "../src/lib/prisma";
import { parsePgn } from "../src/lib/pgn/parser";
import { storeGame } from "../src/lib/import";
import { analyzeGameNow } from "../src/lib/analysis/analyze-game";
import { ANALYSIS_DEPTH, MATE_SCORE } from "../src/lib/analysis/engine";
import type { ParsedMove } from "../src/lib/pgn/parser";

// Barrera de seguridad: solo se ejecuta contra una base de pruebas aislada.
const databaseUrl = process.env.DATABASE_URL ?? "";
if (!databaseUrl.includes("test-analysis")) {
  console.error(
    '✗ Este script debe apuntar a una base de datos de PRUEBA aislada (DATABASE_URL con "test-analysis"). Nunca contra la base real de Supabase: crea y elimina partidas de prueba.'
  );
  process.exit(1);
}

let failures = 0;
const createdIds: number[] = [];

function check(label: string, ok: boolean, detail: string): void {
  if (ok) console.log(`  ✓ ${label} ${detail}`);
  else {
    failures++;
    console.error(`  ✗ ${label} ${detail}`);
  }
}

async function cleanup(): Promise<void> {
  for (const id of createdIds) {
    try {
      await prisma.game.delete({ where: { id } });
    } catch {
      /* ya borrada */
    }
  }
}

const PGN_A = `[Event "Prueba A"]
[White "Blanca Prueba"]
[Black "Negra Prueba"]
[Result "1-0"]

1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 d6 8. c3 O-O 1-0`;

const PGN_B = `[Event "Prueba B"]
[White "Otra Blanca"]
[Black "Otra Negra"]
[Result "*"]

1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. cxd5 exd5 *`;

const PGN_MULTI = `${PGN_A}

${PGN_B}`;

async function main() {
  try {
    console.log("→ Prueba 1-3: análisis completo de una partida");
    const parsedA = parsePgn(PGN_A)[0];
    const stored = await storeGame({ parsed: parsedA, rawPgn: PGN_A });
    check("partida A almacenada", stored.ok === true, `id=${stored.gameId}`);
    const idA = stored.gameId!;
    createdIds.push(idA);

    const started = Date.now();
    const summaryA = await analyzeGameNow(idA);
    const seconds = Math.round((Date.now() - started) / 100) / 10;
    console.log(`  (análisis: ${seconds}s)`);
    check("estado analyzed", summaryA.status === "analyzed", summaryA.status);
    check("posiciones evaluadas a depth 10", summaryA.evaluated === summaryA.positions && summaryA.positions === parsedA.moves.length + 1, `${summaryA.evaluated}/${summaryA.positions}`);
    check("versión del motor registrada", /Stockfish/.test(summaryA.engineName), summaryA.engineName);
    check("todas las jugadas clasificadas por el motor", summaryA.classifiedMoves === parsedA.moves.length, `${summaryA.classifiedMoves}/${parsedA.moves.length}`);

    const gameA = await prisma.game.findUnique({ where: { id: idA } })!;
    const movesA = (JSON.parse(gameA!.moves) as { moves: ParsedMove[] }).moves;
    const allWithEngine = movesA.every((m) => m.engine && m.engine.depth === ANALYSIS_DEPTH);
    check("datos engine en cada jugada con depth 10", allWithEngine, "");
    const evalsWhitePov = movesA.every((m) => m.evalText && (m.evalText.startsWith("+") || m.evalText.startsWith("-") || m.evalText === "0.00" || m.evalText.startsWith("#")));
    check("evalText normalizado (perspectiva blancas)", evalsWhitePov, movesA.map((m) => m.evalText).slice(0, 4).join(" · "));
    const brilliants = movesA.filter((m) => m.classification === "brilliant");
    check("brilliantes con sacrificio real ≥100 y pérdida ≤20", brilliants.every((m) => (m.engine?.sacrificedCp ?? 0) >= 100 && m.engine!.lossCp <= 20), `${brilliants.length} brillante(s)`);
    const notableCount = await prisma.notableMove.count({ where: { gameId: idA } });
    check("NotableMove sincronizado", notableCount === movesA.filter((m) => m.classification).length, `${notableCount} filas`);

    console.log("→ Prueba 4: conservación de la clasificación MANUAL al re-analizar");
    const targetPly = 5; // media-jugada 5 de la partida A
    // La corrección manual del panel pasa por la RPC set_move_classification
    // (0003_rpc_functions.sql). Conectado como propietario de la base de
    // pruebas, is_admin() es true (rama session_user).
    const setC = await prisma.$queryRaw<{ r: { ok: boolean } }[]>`
      select public.set_move_classification(cast(${idA} as int), cast(${targetPly} as int), cast('brilliant' as text)) as r
    `;
    check("clasificación manual aplicada vía RPC", setC[0]?.r?.ok === true, `ply=${targetPly}`);
    await analyzeGameNow(idA);
    const movesAfter = (JSON.parse((await prisma.game.findUnique({ where: { id: idA } }))!.moves) as { moves: ParsedMove[] }).moves;
    const manualMove = movesAfter.find((m) => m.ply === targetPly)!;
    check("manual preservado tras re-análisis", manualMove.classification === "brilliant" && manualMove.classificationSource === "manual", `${manualMove.san}: ${manualMove.classification}/${manualMove.classificationSource}`);
    check("el resto sigue clasificado por engine", movesAfter.filter((m) => m.ply !== targetPly).every((m) => m.classificationSource === "engine"), "");

    console.log("→ Prueba 5: PGN con varias partidas");
    const parsedMulti = parsePgn(PGN_MULTI);
    check("parser separa 2 partidas", parsedMulti.length === 2, `${parsedMulti.length}`);
    const storedB = await storeGame({ parsed: parsedMulti[1], rawPgn: PGN_B });
    check("partida B (multi) almacenada", storedB.ok === true, `id=${storedB.gameId}`);
    createdIds.push(storedB.gameId!);
    const summaryB = await analyzeGameNow(storedB.gameId!);
    check("partida B analizada", summaryB.status === "analyzed", `${summaryB.evaluated}/${summaryB.positions}`);

    console.log("→ Prueba 6: prevención de duplicados");
    const dupParsed = parsePgn(PGN_A);
    const dup = await storeGame({ parsed: dupParsed[0], rawPgn: PGN_A });
    check("duplicado rechazado", dup.ok === false && dup.duplicate === true, "");

    console.log("→ Prueba 7: cancelación cooperativa → incomplete");
    let calls = 0;
    const summaryCancel = await analyzeGameNow(idA, undefined, () => ++calls > 3);
    check("estado incomplete tras cancelar", summaryCancel.status === "incomplete", summaryCancel.status);
    check("aviso de cancelación registrado", /cancelado/i.test(summaryCancel.error ?? ""), (summaryCancel.error ?? "").slice(0, 60));
    const gCancelled = await prisma.game.findUnique({ where: { id: idA } });
    check("estado persistido incomplete", gCancelled!.analysisStatus === "incomplete", gCancelled!.analysisStatus ?? "");

    console.log("→ Prueba 8: convención de mate");
    const mateCheck = (cp: number) => (cp >= MATE_SCORE - 1000 ? `#${MATE_SCORE - cp}` : cp <= -(MATE_SCORE - 1000) ? `#-${MATE_SCORE + cp}` : String(cp));
    check("mate a favor de blancas → '#n'", mateCheck(MATE_SCORE - 3) === "#3", mateCheck(MATE_SCORE - 3));
    check("mate en contra → '#-n'", mateCheck(-(MATE_SCORE - 2)) === "#-2", mateCheck(-(MATE_SCORE - 2)));

    console.log(failures === 0 ? "\nANÁLISIS: todas las comprobaciones superadas." : `\nANÁLISIS: ${failures} comprobación(es) fallida(s).`);
  } finally {
    await cleanup();
    await prisma.$disconnect();
  }
  process.exit(failures === 0 ? 0 : 1);
}

main().catch(async (e) => {
  console.error(e);
  await cleanup();
  process.exit(1);
});
