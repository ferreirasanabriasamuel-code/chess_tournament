// ---------------------------------------------------------------------------
// Análisis de una partida con Stockfish (pipeline completo)
//
//  1. Carga la partida y reconstruye la lista de posiciones legales:
//     posición inicial + posición tras cada media-jugada (N+1 en total).
//  2. Analiza CADA posición con el motor a profundidad fija (go depth 10),
//     una sola instancia de motor reutilizada para toda la partida.
//  3. Para cada media-jugada calcula: evaluación antes/después (perspectiva
//     de blancas), pérdida de ventaja (perspectiva del jugador), coincidencia
//     con la mejor jugada del motor, alternativa (MultiPV 2), sacrificio
//     material (SEE) y clasificación por umbrales documentados.
//  4. Calcula la precisión de cada jugador (fórmula documentada) y los
//     conteos por clasificación.
//  5. Guarda TODO en la base de datos (moves JSON + columnas de análisis) y
//     sincroniza las jugadas destacadas (NotableMove).
//
//  Estados finales: analyzed (todo a profundidad completa) | incomplete
//  (algunas posiciones fallaron / cancelado) | failed (ninguna evaluación).
//  NUNCA se marca analyzed una partida que solo fue parseada.
//
//  Clasificaciones respetadas: 'manual' y 'directive' NUNCA se sobrescriben
//  (prioridad del administrador y del PGN). 'comment' y ausentes se
//  recalculan con el motor (fuente 'engine').
// ---------------------------------------------------------------------------

import { prisma } from "../prisma";
import { Chess } from "chess.js";
import type { ParsedMove } from "../pgn/parser";
import { syncNotableMoves } from "../import";
import { StockfishEngine, ANALYSIS_DEPTH, MATE_SCORE, PIECE_CP, type EngineResult } from "./engine";
import {
  classifyMove,
  evalToText,
  toMoverPov,
  sacrificedOnDestination,
  winPercent,
  moveAccuracy,
} from "./classify";
import { CLASSIFICATION_KEYS, type ClassificationKey } from "../pgn/classifications";

export interface GameAnalysisSummary {
  status: "analyzed" | "incomplete" | "failed";
  positions: number;
  evaluated: number;
  classifiedMoves: number;
  engineName: string;
  depth: number;
  accuracyWhite?: number;
  accuracyBlack?: number;
  error?: string;
}

/** Conteos por clasificación para cada jugador. */
export type AnalysisStats = {
  white: Record<ClassificationKey, number>;
  black: Record<ClassificationKey, number>;
  positions: number;
  evaluated: number;
};

function emptyStats(positions: number, evaluated: number): AnalysisStats {
  const blank = () =>
    Object.fromEntries(CLASSIFICATION_KEYS.map((k) => [k, 0])) as Record<ClassificationKey, number>;
  return { white: blank(), black: blank(), positions, evaluated };
}

/**
 * Ejecuta el análisis COMPLETO de una partida (bloqueante). onProgress(done,
 * total) se invoca tras cada posición para alimentar el progreso en cola; ambos
 * callbacks admiten asíncronía (el worker sondea la base en ellos).
 */
export async function analyzeGameNow(
  gameId: number,
  onProgress?: (done: number, total: number) => void | Promise<void>,
  isCanceled?: () => boolean | Promise<boolean>
): Promise<GameAnalysisSummary> {
  const game = await prisma.game.findUnique({ where: { id: gameId } });
  if (!game) throw new Error("Partida no encontrada.");

  let moves: ParsedMove[];
  let storedData: { moves: ParsedMove[]; initialFen?: string | null; result?: string; warnings?: string[]; errors?: string[] };
  try {
    storedData = JSON.parse(game.moves) as typeof storedData;
    moves = storedData.moves ?? [];
  } catch {
    throw new Error("El JSON de movimientos de la partida está dañado.");
  }
  const initialFen = storedData.initialFen ?? null;
  if (moves.length === 0) throw new Error("La partida no tiene media-jugadas que analizar.");

  // Posiciones legales de la partida: fenBefore de la primera + fenAfter de todas.
  // (fenAfter de la jugada i coincide con fenBefore de la i+1: se analiza una vez.)
  const positions: string[] = [initialFen ?? moves[0].fenBefore, ...moves.map((m) => m.fenAfter)];

  // Valor de la pieza CAPTURADA por cada media-jugada (para el cálculo de
  // sacrificios: un intercambio par no es un sacrificio). Se reproduce la
  // partida con chess.js — las jugadas ya fueron validadas al importar.
  const capturedByPly = new Map<number, number>();
  try {
    const replay = new Chess(initialFen ?? undefined);
    for (const m of moves) {
      const mv = replay.move(m.san);
      capturedByPly.set(m.ply, mv.captured ? (PIECE_CP[mv.captured] ?? 0) : 0);
    }
  } catch {
    // Si la reproducción fallara (no debería: el parser validó cada jugada)
    // los sacrificios se calculan sin descontar la captura — umbral más
    // estricto de facto, nunca menos seguro.
    console.warn("analyze-game: no se pudo reproducir la partida para los valores de captura");
  }

  // Estado inicial del análisis (en proceso, motor y profundidad anunciados)
  const engine = new StockfishEngine();
  await engine.start();
  const engineName = engine.name;
  await prisma.game.update({
    where: { id: gameId },
    data: { analysisStatus: "in_progress", analysisEngine: engineName, analysisDepth: ANALYSIS_DEPTH, analysisError: null },
  });

  const results: (Awaited<ReturnType<StockfishEngine["analyze"]>> | null)[] = new Array(positions.length).fill(null);
  const failedPositions: number[] = [];
  let evaluated = 0;

  try {
    for (let i = 0; i < positions.length; i++) {
      if ((await isCanceled?.()) ?? false) {
        for (let k = i; k < positions.length; k++) failedPositions.push(k);
        break;
      }
      const fen = positions[i];
      let result: EngineResult | null = null;

      // Stockfish no emite una evaluación UCI normal para posiciones
      // terminales (por ejemplo, el jaque mate después de la última jugada).
      // Evaluarlas aquí evita contar el mate final como posición fallida.
      const terminalPosition = new Chess(fen);
      if (terminalPosition.isCheckmate()) {
        const whiteIsMated = terminalPosition.turn() === "w";
        result = {
          scoreCpWhite: whiteIsMated ? -MATE_SCORE : MATE_SCORE,
          mateInWhite: whiteIsMated ? -1 : 1,
          depthReached: ANALYSIS_DEPTH,
          engineName,
        };
      } else if (terminalPosition.isDraw()) {
        result = {
          scoreCpWhite: 0,
          depthReached: ANALYSIS_DEPTH,
          engineName,
        };
      }

      // Reintento seguro: 1 intento extra con motor nuevo si la búsqueda muere.
      // Las posiciones terminales ya tienen evaluación exacta y no llegan al motor.
      for (let attempt = 0; attempt < 2 && !result; attempt++) {
        try {
          result = await engine.analyze(fen, ANALYSIS_DEPTH);
        } catch (firstError) {
          engine.kill();
          if (attempt === 1) {
            failedPositions.push(i);
            console.error(
              `analyze-game: posición ${i + 1}/${positions.length} falló tras reintento:`,
              firstError instanceof Error ? firstError.message : firstError
            );
          } else {
            await engine.start();
          }
        }
      }
      if (result) {
        results[i] = result;
        if (result.depthReached >= ANALYSIS_DEPTH) evaluated++;
        else failedPositions.push(i); // profundidad incompleta: no cuenta como evaluada
      }
      await onProgress?.(i + 1, positions.length);
    }
  } finally {
    engine.terminate();
  }

  const canceled = (await isCanceled?.()) ?? false;

  // ------------------ Sin ninguna evaluación útil → failed ------------------
  if (evaluated === 0) {
    const error = canceled
      ? "Análisis cancelado por el administrador antes de obtener evaluaciones."
      : `Ninguna posición pudo evaluarse (${failedPositions.length} fallos). Verifica el entorno del motor.`;
    await prisma.game.update({
      where: { id: gameId },
      data: { analysisStatus: "failed", analysisError: error, analyzedAt: new Date() },
    });
    return {
      status: "failed",
      positions: positions.length,
      evaluated: 0,
      classifiedMoves: 0,
      engineName,
      depth: ANALYSIS_DEPTH,
      error,
    };
  }

  // ------------------ Construcción de datos por media-jugada ------------------
  const stats = emptyStats(positions.length, evaluated);
  let accWhiteSum = 0;
  let accWhiteN = 0;
  let accBlackSum = 0;
  let accBlackN = 0;
  let engineClassified = 0;

  for (let idx = 0; idx < moves.length; idx++) {
    const m = moves[idx];
    const before = results[idx]; // posición ANTES de la jugada (índice idx)
    const after = results[idx + 1]; // posición DESPUÉS de la jugada
    if (!before || !after) continue; // posición adyacente sin análisis: sin datos
    if (before.depthReached < ANALYSIS_DEPTH || after.depthReached < ANALYSIS_DEPTH) continue;

    const isBestMatch =
      before.bestMoveUci != null &&
      before.bestMoveUci.slice(0, 2) === m.from &&
      before.bestMoveUci.slice(2, 4) === m.to;

    // Pérdida de la segunda mejor respecto a la mejor (perspectiva del jugador)
    let secondBestGapMoverCp: number | undefined;
    if (before.secondBestCpWhite != null) {
      const gapWhite = before.scoreCpWhite - before.secondBestCpWhite;
      secondBestGapMoverCp = Math.max(0, toMoverPov(gapWhite, m.color));
    }

    // Sacrificio material REAL en la casilla de destino: lo que el rival
    // puede ganar recapturando (SEE con recapturas alternadas) MENOS el
    // valor de la pieza capturada por la propia jugada. Un intercambio par
    // (dama por dama, alfil por alfil) queda en 0; solo se consideran
    // sacrificios de ≥ 100 cp.
    const opponentGain = sacrificedOnDestination(m.fenAfter, m.to);
    const netSacrifice = Math.max(0, opponentGain - (capturedByPly.get(m.ply) ?? 0));
    const sacrificedCp = netSacrifice >= 100 ? netSacrifice : undefined;

    const outcome = classifyMove({
      color: m.color,
      ply: m.ply,
      evalBeforeCpWhite: before.scoreCpWhite,
      evalAfterCpWhite: after.scoreCpWhite,
      isBestMatch,
      secondBestGapMoverCp,
      sacrificedCp,
    });

    // Evaluaciones normalizadas (blancas) en texto para toda la interfaz
    if (!m.pgnEvalText && m.evalText) m.pgnEvalText = m.evalText; // se conserva el dato del PGN
    m.evalText = evalToText(after.scoreCpWhite);

    m.engine = {
      evalBeforeCp: before.scoreCpWhite,
      evalAfterCp: after.scoreCpWhite,
      lossCp: outcome.lossCp,
      isBestMatch,
      bestMoveSan: before.bestMoveSan,
      bestMoveUci: before.bestMoveUci,
      secondBestSan: before.secondBestSan,
      secondBestLossCp: secondBestGapMoverCp,
      sacrificedCp,
      depth: before.depthReached,
    };

    // Clasificación: manual y directive tienen prioridad; comment/ausente → engine
    const source = m.classificationSource;
    if (source !== "manual" && source !== "directive") {
      m.classification = outcome.classification;
      m.classificationSource = "engine";
      engineClassified++;
    }

    // Precisión (fórmula documentada) y conteos
    const acc = moveAccuracy(
      winPercent(toMoverPov(before.scoreCpWhite, m.color)),
      winPercent(toMoverPov(after.scoreCpWhite, m.color))
    );
    if (m.color === "white") {
      accWhiteSum += acc;
      accWhiteN++;
    } else {
      accBlackSum += acc;
      accBlackN++;
    }
    if (m.classification) stats[m.color][m.classification]++;
  }

  // ------------------ Persistencia ------------------
  const status: GameAnalysisSummary["status"] = evaluated === positions.length ? "analyzed" : "incomplete";
  const error = canceled
    ? `Análisis cancelado por el administrador: ${evaluated}/${positions.length} posiciones evaluadas.`
    : status === "incomplete"
      ? `Análisis incompleto: ${evaluated}/${positions.length} posiciones evaluadas (profundidad ${ANALYSIS_DEPTH}); ${failedPositions.length} posición(es) fallaron.`
      : null;

  const statsJson = JSON.stringify(stats);
  await prisma.$transaction(async (tx) => {
    await tx.game.update({
      where: { id: gameId },
      data: {
        moves: JSON.stringify({
          ...storedData,
          moves,
        }),
        hasEvals: true,
        analysisStatus: status,
        analysisEngine: engineName,
        analysisDepth: ANALYSIS_DEPTH,
        analyzedAt: new Date(),
        analysisError: error,
        accuracyWhite: accWhiteN > 0 ? Math.round((accWhiteSum / accWhiteN) * 10) / 10 : null,
        accuracyBlack: accBlackN > 0 ? Math.round((accBlackSum / accBlackN) * 10) / 10 : null,
        analysisStats: statsJson,
      },
    });
  });
  // Las jugadas destacadas se regeneran desde el JSON actualizado
  await syncNotableMoves(gameId);

  return {
    status,
    positions: positions.length,
    evaluated,
    classifiedMoves: engineClassified,
    engineName,
    depth: ANALYSIS_DEPTH,
    accuracyWhite: accWhiteN > 0 ? Math.round((accWhiteSum / accWhiteN) * 10) / 10 : undefined,
    accuracyBlack: accBlackN > 0 ? Math.round((accBlackSum / accBlackN) * 10) / 10 : undefined,
    error: error ?? undefined,
  };
}
