// ---------------------------------------------------------------------------
// Lógica de importación COMPARTIDA entre el navegador y los scripts de
// servidor. No tiene dependencias de Prisma ni de Node: el mismo código
// construye el payload que viaja a la función RPC import_game / replace_game_pgn
// (Supabase) y el que usan la semilla y el importador SQLite→Supabase.
// ---------------------------------------------------------------------------

import { pgnHash, type ParsedGame, type ParsedMove } from "./pgn/parser";
import { sortKeyFromDate } from "./format";
import { CLASSIFICATION_KEYS, type ClassificationKey } from "./pgn/classifications";

export interface StoreGameInput {
  parsed: ParsedGame;
  rawPgn: string;
  divisionId?: number | null;
  tournamentId?: number | null;
  encounterId?: number | null;
  isDemo?: boolean;
  /** Marcar la partida como final del torneo indicado (requiere tournamentId). */
  isFinal?: boolean;
}

/** Fila de NotableMove derivada de una media-jugada clasificada. */
export interface NotableMoveRow {
  ply: number;
  moveNumber: number;
  color: string;
  san: string;
  classification: string;
  comment: string | null;
  evalText: string | null;
  fenBefore: string;
  fenAfter: string;
}

/** Las 10 clasificaciones admitidas (una por media-jugada clasificada). */
const VALID_CLASSIFICATIONS = new Set<string>(CLASSIFICATION_KEYS);

/** ¿Tiene la partida algún error que impida almacenarla? */
export function isImportable(parsed: ParsedGame): boolean {
  return parsed.moves.length > 0 && parsed.errors.length === 0;
}

export function isValidClassification(value: string): value is ClassificationKey {
  return VALID_CLASSIFICATIONS.has(value);
}

/** Filas de NotableMove derivadas de los movimientos con clasificación. */
export function buildNotableRows(moves: ParsedMove[]): NotableMoveRow[] {
  return moves
    .filter((m) => m.classification)
    .map((m) => ({
      ply: m.ply,
      moveNumber: m.moveNumber,
      color: m.color,
      san: m.san,
      classification: m.classification as string,
      comment: m.comment ?? null,
      evalText: m.evalText ?? null,
      fenBefore: m.fenBefore,
      fenAfter: m.fenAfter,
    }));
}

/** Serializa `Game.moves` con el formato histórico (compatibilidad con lectores). */
export function serializeMoves(parsed: ParsedGame): string {
  return JSON.stringify({
    moves: parsed.moves,
    initialFen: parsed.initialFen ?? null,
    result: parsed.result,
    warnings: parsed.warnings,
    errors: parsed.errors,
  });
}

/**
 * Payload listo para la función RPC `import_game(p jsonb)` de Supabase.
 * El hash (anti-duplicados) se calcula aquí con Web Crypto.
 */
export async function buildImportPayload(input: StoreGameInput) {
  const { parsed, rawPgn } = input;
  const headers = parsed.headers;
  return {
    game: {
      white: headers["White"] || "Blancas",
      black: headers["Black"] || "Negras",
      whiteElo: headers["WhiteElo"] || null,
      blackElo: headers["BlackElo"] || null,
      event: headers["Event"] || null,
      site: headers["Site"] || null,
      date: headers["Date"] || null,
      sortDate: sortKeyFromDate(headers["Date"] ?? null),
      round: headers["Round"] || null,
      result: parsed.result,
      eco: headers["ECO"] || null,
      openingName: headers["Opening"] || null,
      pgnOriginal: rawPgn,
      pgnHash: await pgnHash(rawPgn),
      moves: serializeMoves(parsed),
      headers: JSON.stringify(headers),
      plyCount: parsed.moves.length,
      hasEvals: parsed.moves.some((m) => m.evalText),
      // La partida entra a la cola de análisis con motor: aún NO está
      // analizada — solo parseada. El pipeline del worker actualiza este estado.
      divisionId: input.divisionId ?? null,
      tournamentId: input.tournamentId ?? null,
      isDemo: input.isDemo ?? false,
    },
    notableMoves: buildNotableRows(parsed.moves),
    encounterId: input.encounterId ?? null,
    isFinal: input.isFinal ?? false,
  };
}
