// ---------------------------------------------------------------------------
// Clasificación automática de jugadas a partir del análisis real del motor
//
// TODO el cálculo parte de evaluaciones REALES de Stockfish (guardadas junto
// a la jugada); nada se inventa. Las convenciones:
//
//   * Todas las evaluaciones están normalizadas a perspectiva de BLANCAS:
//     +1.25 ventaja blanca, -0.80 ventaja negra, 0.00 igualdad,
//     #3 mate de blancas en 3, #-2 mate de negras en 2 (cp de mate =
//     MATE_SCORE - n, de modo que un mate más corto siempre puntúa más).
//
//   * La PÉRDIDA DE VENTAJA (lossCp) de una jugada compara, desde la
//     perspectiva del JUGADOR QUE MOVIO:
//         lossCp = (mejor evaluación disponible antes de la jugada)
//                - (evaluación resultante después de la jugada)
//     «La mejor evaluación disponible antes» es la evaluación del motor para
//     la posición anterior: como el motor busca la mejor continuación de
//     quien mueve, esa comparación ya considera alternativas, cambios de
//     turno y posiciones ganadas/perdidas/igualadas. Las secuencias de mate
//     se comparan en la escala de cp de mate, de modo que «mate en 5 →
//     mate en 4» pierde 1 cp y «mate a favor → mate en contra» pierde el
//     máximo. Valores negativos (la jugada mejora lo que el motor esperaba)
//     se recortan a 0.
//
// UMBRALES (centipeones de pérdida; documentados también en docs/):
//   best       : la jugada ES la mejor del motor (coincidencia de casillas)
//                o pierde ≤ 5 cp.
//   excellent  : pierde ≤ 25 cp.
//   good       : pierde ≤ 60 cp.
//   inaccuracy : pierde ≤ 110 cp.
//   mistake    : pierde ≤ 250 cp.
//   blunder    : pierde más de 250 cp.
//   book       : primeras 8 media-jugadas con pérdida ≤ 30 cp y posición
//                dentro de ±50 cp (teoría plausible; sin base de aperturas
//                no se puede afirmar más, y el criterio queda documentado).
//   miss       : había victoria clara (≥ +150 cp para quien movía) y tras la
//                jugada ya no la hay (< +50 cp): «había algo mucho mejor».
//   great      : la jugada es la mejor del motor Y la segunda mejor pierde
//                ≥ 200 cp respecto a ella (única jugada que mantiene la
//                posición — criterio objetivo con MultiPV 2).
//   brilliant  : sacrificio material real (SEE ≥ 100 cp en la casilla de
//                destino, contando las recapturas) y pérdida ≤ 20 cp y la
//                posición resultante no es perdida (≥ -100 cp para quien
//                movió). No basta con que sea difícil: el motor debe
//                confirmar que funciona.
//
// PRECEDENCIA: brilliant > great > blunder > mistake > miss > inaccuracy >
//              book > best > excellent > good.
//   (un error grave sigue siendo error garrafal aunque fuera de apertura;
//    «book» solo desplaza a las buenas jugadas de la fase de apertura)
//
// PRECISIÓN (fórmula documentada, tipo Lichess — NO reproduce el porcentaje
// exacto de Chess.com):
//   winPct(cp)  = 50 + 50 * (2 / (1 + e^(-0.00368208 * cp)) - 1)
//   accPorJugada = 103.1668 * e^(-0.04354 * (winAntes - winDespués)) - 3.1669
//   (winAntes/Después desde la perspectiva del jugador; recorte a [0, 100];
//    la precisión de la partida es la media de sus jugadas analizadas)
// ---------------------------------------------------------------------------

import { Chess } from "chess.js";
import { PIECE_CP, MATE_SCORE } from "./engine";
import type { ClassificationKey } from "../pgn/classifications";

export const BOOK_MAX_PLY = 8;
const BEST_MAX_LOSS = 5;
const EXCELLENT_MAX_LOSS = 25;
const GOOD_MAX_LOSS = 60;
const INACCURACY_MAX_LOSS = 110;
const MISTAKE_MAX_LOSS = 250;
const BOOK_MAX_LOSS = 30;
const BOOK_MAX_ABS_EVAL = 50;
const MISS_WAS_WINNING = 150;
const MISS_STILL_WINNING = 50;
const GREAT_SECOND_GAP = 200;
const BRILLIANT_MIN_SACRIFICE = 100;
const BRILLIANT_MAX_LOSS = 20;
const BRILLIANT_MIN_EVAL_MOVER = -100;

/** Formatea una evaluación en cp (blancas) al texto de la convención. */
export function evalToText(cpWhite: number): string {
  if (Math.abs(cpWhite) >= MATE_SCORE - 1000) {
    // Cuantos menos movimientos para el mate, más cp: recupera el «mate en n»
    const n = MATE_SCORE - Math.abs(cpWhite);
    const mate = Math.max(1, Math.round(n));
    return cpWhite > 0 ? `#${mate}` : `#-${mate}`;
  }
  const pawns = cpWhite / 100;
  const rounded = Math.round(pawns * 100) / 100;
  if (rounded === 0) return "0.00";
  const abs = Math.abs(rounded).toFixed(2).replace(/0$/, "");
  return (rounded > 0 ? "+" : "-") + abs;
}

/** Convierte una evaluación (blancas) a la perspectiva del jugador. */
export function toMoverPov(cpWhite: number, color: "white" | "black"): number {
  return color === "white" ? cpWhite : -cpWhite;
}

/** Pérdida de ventaja de la jugada, desde la perspectiva del jugador. */
export function computeLoss(evalBeforeCpWhite: number, evalAfterCpWhite: number, color: "white" | "black"): number {
  const before = toMoverPov(evalBeforeCpWhite, color);
  const after = toMoverPov(evalAfterCpWhite, color);
  return Math.max(0, before - after);
}

// ---------------------------------------------------------------------------
// Veredicto de una jugada
// ---------------------------------------------------------------------------

export interface MoveOutcomeInput {
  color: "white" | "black";
  ply: number;
  evalBeforeCpWhite: number;
  evalAfterCpWhite: number;
  isBestMatch: boolean;
  /** Pérdida de la SEGUNDA mejor respecto a la mejor (cp del jugador):
   *  qué「única」es la mejor jugada. */
  secondBestGapMoverCp?: number;
  /** Sacrificio material detectado por SEE en la casilla destino (cp, ≥ 0). */
  sacrificedCp?: number;
}

export interface MoveOutcome {
  classification: ClassificationKey;
  lossCp: number;
}

/** Aplica los umbrales documentados arriba. */
export function classifyMove(input: MoveOutcomeInput): MoveOutcome {
  const loss = computeLoss(input.evalBeforeCpWhite, input.evalAfterCpWhite, input.color);
  const moverAfter = toMoverPov(input.evalAfterCpWhite, input.color);

  // 1) Brillante: sacrificio real que el motor confirma como (casi) mejor.
  if (
    (input.sacrificedCp ?? 0) >= BRILLIANT_MIN_SACRIFICE &&
    loss <= BRILLIANT_MAX_LOSS &&
    moverAfter >= BRILLIANT_MIN_EVAL_MOVER
  ) {
    return { classification: "brilliant", lossCp: loss };
  }

  // 2) Gran jugada: la mejor y la única que mantiene la posición.
  if (input.isBestMatch && (input.secondBestGapMoverCp ?? 0) >= GREAT_SECOND_GAP) {
    return { classification: "great", lossCp: loss };
  }

  // 3) Errores por pérdida de ventaja
  if (loss > MISTAKE_MAX_LOSS) return { classification: "blunder", lossCp: loss };
  if (loss > INACCURACY_MAX_LOSS) return { classification: "mistake", lossCp: loss };

  // 4) Fallo: se tenía una victoria clara y se dejó escapar
  const moverBefore = toMoverPov(input.evalBeforeCpWhite, input.color);
  if (moverBefore >= MISS_WAS_WINNING && moverAfter < MISS_STILL_WINNING) {
    return { classification: "miss", lossCp: loss };
  }

  // 5) Imprecisión
  if (loss > GOOD_MAX_LOSS) return { classification: "inaccuracy", lossCp: loss };

  // 6) Libro: apertura con pérdida mínima (fase temprana, posición igualada)
  if (input.ply <= BOOK_MAX_PLY && loss <= BOOK_MAX_LOSS && Math.abs(input.evalAfterCpWhite) <= BOOK_MAX_ABS_EVAL) {
    return { classification: "book", lossCp: loss };
  }

  // 7) Mejor / excelente / buena
  if (input.isBestMatch || loss <= BEST_MAX_LOSS) return { classification: "best", lossCp: loss };
  if (loss <= EXCELLENT_MAX_LOSS) return { classification: "excellent", lossCp: loss };
  return { classification: "good", lossCp: loss };
}

// ---------------------------------------------------------------------------
// Veredicto del administrador (manual): prioridad máxima.
// El pipeline no sobrescribe una clasificación con source 'manual' ni
// 'directive' (ver analyze-game.ts).
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Sacrificio material (SEE simplificado sobre la casilla de destino)
// ---------------------------------------------------------------------------

/**
 * Intercambio estático (SEE) sobre `target` para la posición dada, desde la
 * perspectiva del bando AL TURNO de `fen`: cuánto material GANARÍA iniciando
 * las capturas en esa casilla, asumiendo recapturas alternadas con el atacante
 * más barato (los intercambios que pierden material no se inician). Es la
 * definición estándar de SEE de capturas; las piezas que "rayan" detrás de
 * otra se ignoran (documentado).
 */
export function seeCapture(fen: string, target: string): number {
  let chess: Chess;
  try {
    chess = new Chess(fen);
  } catch {
    return 0;
  }
  const pieceOnTarget = chess.get(target as never);
  if (!pieceOnTarget) return 0;
  const victimValue = PIECE_CP[pieceOnTarget.type] ?? 0;

  // Capturas legales del bando al turno sobre la casilla
  const captures = chess
    .moves({ verbose: true })
    .filter((m) => m.to === target && m.captured);
  if (captures.length === 0) return 0;

  // El atacante más barato minimiza la exposición a la recaptura
  const cheapest = captures.reduce((a, b) => ((PIECE_CP[a.piece] ?? 0) <= (PIECE_CP[b.piece] ?? 0) ? a : b));
  try {
    chess.move(cheapest.san);
  } catch {
    return 0;
  }

  // La respuesta del rival solo se produce si le compensa (recorte clásico)
  const reply = seeCapture(chess.fen(), target);
  return victimValue - Math.max(0, reply);
}

/**
 * Sacrificio del jugador que acaba de mover: tras su jugada, ¿cuánto
 * material puede ganar el rival capturando en la casilla de destino (con
 * recapturas)? Devuelve el valor en cp (≥ 0) solo si el rival tiene el turno;
 * se calcula sobre la posición FEN después de la jugada.
 */
export function sacrificedOnDestination(fenAfter: string, target: string): number {
  const gainForOpponent = seeCapture(fenAfter, target);
  return Math.max(0, gainForOpponent);
}

// ---------------------------------------------------------------------------
// Precisión (fórmula tipo Lichess, documentada en la cabecera)
// ---------------------------------------------------------------------------

/** Probabilidad de victoria (%) del bando que mueve, según la evaluación. */
export function winPercent(cpMoverPov: number): number {
  const clamped = Math.max(-MATE_SCORE, Math.min(MATE_SCORE, cpMoverPov));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * clamped)) - 1);
}

/** Precisión de UNA jugada (0-100) a partir de la pérdida de win%. */
export function moveAccuracy(winBefore: number, winAfter: number): number {
  const drop = Math.max(0, winBefore - winAfter);
  const acc = 103.1668 * Math.exp(-0.04354 * drop) - 3.1669;
  return Math.max(0, Math.min(100, acc));
}
