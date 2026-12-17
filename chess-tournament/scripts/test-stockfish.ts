// ---------------------------------------------------------------------------
// Prueba del motor de análisis (Stockfish) sobre el wrapper UCI.
//
// Comprueba, con posiciones de verificación conocidas:
//   1. El motor arranca y reporta su versión EXACTA (id name).
//   2. «go depth 10» se aplica de verdad (depthReached ≥ 10).
//   3. La normalización de signos a perspectiva de BLANCAS es correcta
//      (posición igualada, ventaja blanca con blancas al turno, ventaja
//      blanca con negras al turno —los signos se invierten bien— y mate).
//   4. MultiPV 2 entrega la segunda mejor jugada.
//
// Uso: npm run test:stockfish
// ---------------------------------------------------------------------------

import { StockfishEngine, ANALYSIS_DEPTH, MATE_SCORE } from "../src/lib/analysis/engine";

let failures = 0;

function check(label: string, ok: boolean, detail: string): void {
  if (ok) {
    console.log(`  ✓ ${label} ${detail}`);
  } else {
    failures++;
    console.error(`  ✗ ${label} ${detail}`);
  }
}

async function main() {
  const engine = new StockfishEngine();
  console.log("→ Arrancando el motor…");
  await engine.start();
  console.log(`  versión registrada: ${engine.name}`);

  // 1) Posición inicial: igualdad, depth 10 alcanzado
  const start = await engine.analyze(
    "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
    ANALYSIS_DEPTH
  );
  console.log(`  startpos: eval=${start.scoreCpWhite} depth=${start.depthReached} best=${start.bestMoveSan} (2ª=${start.secondBestSan})`);
  check("depth 10 realmente aplicado (startpos)", start.depthReached >= ANALYSIS_DEPTH, `(depthReached=${start.depthReached})`);
  check("startpos ≈ igualdad", Math.abs(start.scoreCpWhite) < 60, `(eval=${start.scoreCpWhite} cp)`);
  check("bestmove presente", !!start.bestMoveUci, `(${start.bestMoveUci})`);
  check("MultiPV 2 activo (segunda mejor)", !!start.secondBestUci, `(${start.secondBestUci})`);

  // 2) Ventaja blanca clara (negras sin dama, blancas completas):
  //    ≈ +9 peones. Con blancas al turno el motor informa positivo.
  const whiteAdv = await engine.analyze(
    "rnb1kbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
    ANALYSIS_DEPTH
  );
  console.log(`  blancas mejoran: eval=${whiteAdv.scoreCpWhite} best=${whiteAdv.bestMoveSan}`);
  check("ventaja blanca con blancas al turno (signo +)", whiteAdv.scoreCpWhite > 200, `(eval=${whiteAdv.scoreCpWhite} cp)`);

  // 3) La misma ventaja blanca pero con NEGRAS al turno: el motor informa
  //    desde el punto de vista de negras (negativo); el wrapper debe invertirlo.
  const whiteAdvBlackTurn = await engine.analyze(
    "rnb1kbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1",
    ANALYSIS_DEPTH
  );
  console.log(`  mismas piezas, negras al turno: eval=${whiteAdvBlackTurn.scoreCpWhite} best=${whiteAdvBlackTurn.bestMoveSan}`);
  check("ventaja blanca con negras al turno (signo invertido correctamente)", whiteAdvBlackTurn.scoreCpWhite > 200, `(eval=${whiteAdvBlackTurn.scoreCpWhite} cp)`);

  // 4) Mate en 1 para blancas: posición anterior al «mate del pastor»
  //    (1.e4 e5 2.Bc4 Nc6 3.Qh5 Nf6?? — ahora 4.Qxf7#).
  const mate1 = await engine.analyze(
    "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 0 4",
    ANALYSIS_DEPTH
  );
  console.log(`  mate en 1 blanco: eval=${mate1.scoreCpWhite} mateIn=${mate1.mateInWhite} best=${mate1.bestMoveSan}`);
  check("mate para blancas detectado", mate1.scoreCpWhite >= MATE_SCORE - 5, `(eval=${mate1.scoreCpWhite})`);

  // 5) Mate EN CONTRA de blancas: «mate del loco» pendiente (negras al turno
  //    con 1…Qh4# disponible: blancas al turno no —negras mueven y dan mate).
  const mated = await engine.analyze(
    "rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2",
    ANALYSIS_DEPTH
  );
  console.log(`  mate en contra de blancas: eval=${mated.scoreCpWhite} mateIn=${mated.mateInWhite} best=${mated.bestMoveSan}`);
  check("mate contra blancas con signo negativo", mated.scoreCpWhite <= -(MATE_SCORE - 5), `(eval=${mated.scoreCpWhite})`);

  // 6) Un FEN con más de 32 piezas NO debe llegar al motor (lo mataría):
  //    el wrapper lo rechaza y el proceso sigue vivo.
  let rejected = false;
  try {
    await engine.analyze("rnbqkbnr/pppp1ppp/8/4p2Q/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 1", ANALYSIS_DEPTH);
  } catch {
    rejected = true; // este FEN tiene 33 piezas (dos damas blancas)
  }
  check("FEN inválido rechazado sin matar el motor", rejected && engine.alive, `(alive=${engine.alive})`);

  engine.terminate();
  console.log(failures === 0 ? "\nMOTOR: todas las comprobaciones superadas." : `\nMOTOR: ${failures} comprobación(es) fallida(s).`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
