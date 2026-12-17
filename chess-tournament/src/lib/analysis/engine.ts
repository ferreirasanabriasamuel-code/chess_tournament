// ---------------------------------------------------------------------------
// Wrapper del motor de ajedrez Stockfish (protocolo UCI) para Node.js
//
// Motor: paquete oficial npm «stockfish» (Stockfish.js, de Nathan Rugg /
// Chess.com — la compilación WASM de referencia que usa el propio
// stockfishchess.org en la web). La versión EXACTA se registra en cada
// análisis leyendo la línea `id name …` del propio motor: nunca se asume.
//
// Se usa la variante «single» (red completa, un solo hilo): funciona en
// cualquier Node moderno sin SharedArrayBuffer, en local y en CI.
//
// Protocolo aplicado por posición (exactamente lo que exige la
// especificación):
//   position fen <FEN>
//   go depth 10        ← profundidad FIJA; nunca se aumenta ni se usa tiempo
//   …info depth N … score cp|mate X … pv …
//   bestmove e2e4 ponder …
//
// Convención de signos: Stockfish informa el score desde la perspectiva del
// bando AL TURNO (STM). Este wrapper lo normaliza SIEMPRE a perspectiva de
// blancas: +cp ventaja blanca, -cp ventaja negra. Mate: «mate N» del STM se
// convierte a cp con MATE_SCORE - |N| (un mate más corto vale más) y el
// signo se ajusta según el color del bando al turno.
//
// Robustez:
//  - Una sola instancia de proceso reutilizada para toda la partida.
//  - Timeout por posición con auto-recuperación: si una búsqueda se cuelga,
//    el proceso se mata y la siguiente posición re-arranca un motor nuevo.
//  - terminate() garantiza que no queden procesos colgados.
// ---------------------------------------------------------------------------

import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { Chess } from "chess.js";

/** Profundidad fija del análisis (especificación: «go depth 10»). */
export const ANALYSIS_DEPTH = 10;
/** Sabor del motor oficial: red completa, un hilo. */
export const ENGINE_FLAVOR = "single";
/** Versión EXACTA del paquete oficial que instala la aplicación si falta. */
export const STOCKFISH_PACKAGE_SPEC = "stockfish@19.0.2";
/** Valor cp de un mate (el mate más corto siempre puntúa más). */
export const MATE_SCORE = 100000;
/** Timeout por posición (ms). Una búsqueda depth 10 tarda normalmente ≪ 1 s. */
export const POSITION_TIMEOUT_MS = 20000;
/** Valor material en cp para detectar sacrificios (ver SEE). */
export const PIECE_CP: Record<string, number> = { p: 100, n: 300, b: 320, r: 500, q: 900, k: 0 };

export interface EngineResult {
  /** Evaluación normalizada a BLANCAS (cp; mate ≈ ±(MATE_SCORE - n)). */
  scoreCpWhite: number;
  /** Mate en N desde la perspectiva de blancas (+ blancas da mate, - recibe). */
  mateInWhite?: number;
  /** Profundidad UCI alcanzada realmente en esta búsqueda. */
  depthReached: number;
  /** Mejor jugada del motor (UCI, p. ej. "e2e4"; con promoción "e7e8q"). */
  bestMoveUci?: string;
  /** Mejor jugada en SAN para la posición analizada. */
  bestMoveSan?: string;
  /** Segunda mejor jugada (UCI) — la mejor ENTRE LAS DEMÁS (MultiPV 2). */
  secondBestUci?: string;
  /** Segunda mejor jugada en SAN. */
  secondBestSan?: string;
  /** Ventaja de la segunda mejor, normalizada a blancas (cp). */
  secondBestCpWhite?: number;
  /** Nombre EXACTO que reportó el motor ("Stockfish 19 WASM"). */
  engineName: string;
}

interface InfoLine {
  depth: number;
  multipv: number;
  scoreCpStm: number; // cp normalizado a quien mueve
  mateStm?: number; // mate en N para quien mueve (negativo = mate en contra)
  pvUci: string[];
}

interface Waiter {
  pattern: RegExp;
  resolve: (match: RegExpMatchArray | null) => void;
}

/** Comando para arrancar el motor: paquete npm (JS+WASM vía node) o
 *  binario del sistema en PATH. Ambos son compilaciones oficiales. */
interface EngineCommand {
  cmd: string;
  args: string[];
}

/**
 * Resuelve el comando del motor SIN depender del paquete en tiempo de
 * compilación: el paquete npm «stockfish» se importa dinámicamente si está
 * instalado; si no, se usa el binario «stockfish» del sistema (PATH). Así
 * el build de producción no exige la dependencia (≈100 MB) y el despliegue
 * en CI sigue siendo viable con `npm ci` sobre un lock sin el motor.
 */
async function resolveEngineCommand(): Promise<EngineCommand> {
  try {
    const mod = (await import("stockfish")) as unknown as {
      findEngine?: (flavor?: string) => string;
      default?: { findEngine?: (flavor?: string) => string };
    };
    const findEngine = mod.findEngine ?? mod.default?.findEngine;
    if (findEngine) {
      const enginePath = findEngine(ENGINE_FLAVOR);
      if (enginePath) return { cmd: process.execPath, args: [enginePath] };
    }
  } catch {
    // Paquete no instalado: se prueba el binario del sistema.
  }
  // Binario oficial del sistema (p. ej. apt install stockfish). El arranque
  // real verifica que hable UCI; si no existe, spawn lanza ENOENT y start()
  // lo traduce a un error claro.
  return { cmd: "stockfish", args: [] };
}

export const NO_ENGINE_ERROR =
  "No se encontró ningún motor de análisis: instala el paquete oficial (npm install stockfish@19.0.2) o el binario del sistema (stockfish).";

export class StockfishEngine {
  private child: ChildProcessWithoutNullStreams | null = null;
  private buffer = "";
  private engineName = "Stockfish (versión no registrada)";
  private waiters: Waiter[] = [];
  private infoListener: ((line: string) => void) | null = null;

  /** Nombre exacto que reportó el motor en el saludo UCI. */
  get name(): string {
    return this.engineName;
  }

  /** ¿El proceso actual está vivo? */
  get alive(): boolean {
    return this.child != null && this.child.exitCode == null && !this.child.killed;
  }

  async start(): Promise<void> {
    if (this.alive) return;
    const { cmd, args } = await resolveEngineCommand();
    this.buffer = "";
    this.waiters = [];
    let spawnFailed: ((err: Error) => void) | null = null;
    const spawnError = new Promise<never>((_, reject) => {
      spawnFailed = (err) => {
        this.child = null;
        reject(new Error(`${NO_ENGINE_ERROR} (detalle: ${err.message})`));
      };
    });
    try {
      this.child = spawn(cmd, args, { stdio: "pipe" });
    } catch (err) {
      throw new Error(`${NO_ENGINE_ERROR} (detalle: ${err instanceof Error ? err.message : String(err)})`);
    }
    this.child.on("error", (err: Error) => spawnFailed?.(err));
    this.child.stdout.setEncoding("utf8");
    this.child.stdout.on("data", (chunk: string) => this.onData(chunk));
    this.child.stderr.setEncoding("utf8");
    this.child.stderr.on("data", () => {
      /* el motor escribe avisos de carga en stderr: se ignoran */
    });
    this.child.on("exit", () => {
      this.child = null;
    });

    // Saludo UCI: uci → uciok (capturando el nombre EXACTO del motor).
    // Si el binario no existe, spawnError gana la carrera con un mensaje claro.
    this.send("uci");
    await Promise.race([this.waitLine(/^uciok$/, 15000), spawnError]);

    // MultiPV 2: devuelve la mejor y la segunda mejor en una sola búsqueda.
    // La segunda mejor es necesaria para justificar «gran jugada» (única
    // buena) y «fallo» (había algo mucho mejor) con datos reales.
    this.send("setoption name MultiPV value 2");
    this.send("setoption name Hash value 64");
    this.send("isready");
    await this.waitLine(/^readyok$/, 10000);
  }

  /** Analiza una posición a profundidad FIJA. Nunca usa límite de tiempo. */
  async analyze(fen: string, depth = ANALYSIS_DEPTH): Promise<EngineResult> {
    // Validación previa: un FEN inválido MATARÍA el proceso del motor
    // (Stockfish 19 hace exit(1) ante FEN con más de 32 piezas). Aquí se
    // detecta antes y el proceso sobrevive.
    const fenError = validateFenBasic(fen);
    if (fenError) throw new Error(`FEN no válido para el motor: ${fenError}`);
    if (!this.alive) await this.start();

    const chess = new Chess(fen);
    const whiteToMove = chess.turn() === "w";

    const best = { depth: -1, info: null as InfoLine | null };
    const second = { depth: -1, info: null as InfoLine | null };
    let bestmoveUci: string | undefined;
    let finished = false;

    this.infoListener = (line) => {
      const info = parseInfoLine(line);
      if (!info) return;
      if (info.multipv === 1) {
        if (info.depth >= best.depth) {
          best.depth = info.depth;
          best.info = info;
        }
      } else if (info.multipv === 2) {
        if (info.depth >= second.depth) {
          second.depth = info.depth;
          second.info = info;
        }
      }
    };

    const bestmovePromise = this.waitLine(/^bestmove\s+(\S+)/, POSITION_TIMEOUT_MS + 5000)
      .then((m) => {
        bestmoveUci = m?.[1];
        finished = true;
        this.infoListener = null;
      })
      .catch(() => {
        this.infoListener = null;
        this.kill();
        throw new Error(`El motor no completó «go depth ${depth}» en el tiempo máximo (${POSITION_TIMEOUT_MS} ms).`);
      });

    this.send("ucinewgame");
    this.send("isready");
    await this.waitLine(/^readyok$/, POSITION_TIMEOUT_MS);
    this.send(`position fen ${fen}`);
    this.send(`go depth ${depth}`); // profundidad fija: niveles de búsqueda, no segundos

    await bestmovePromise;
    void finished;

    if (!bestmoveUci) throw new Error("El motor no devolvió bestmove.");
    if (best.info == null) throw new Error("El motor no emitió ninguna evaluación para la posición.");

    const info = best.info;
    // Normalización STM → blancas (sin invertir signos por error)
    let scoreCpWhite: number;
    let mateInWhite: number | undefined;
    if (info.mateStm != null) {
      mateInWhite = whiteToMove ? info.mateStm : -info.mateStm;
      scoreCpWhite =
        mateInWhite > 0 ? MATE_SCORE - mateInWhite : mateInWhite < 0 ? -(MATE_SCORE - Math.abs(mateInWhite)) : 0;
    } else {
      scoreCpWhite = whiteToMove ? info.scoreCpStm : -info.scoreCpStm;
    }

    let secondCpWhite: number | undefined;
    if (second.info) {
      const s = second.info;
      if (s.mateStm != null) {
        const m = whiteToMove ? s.mateStm : -s.mateStm;
        secondCpWhite = m > 0 ? MATE_SCORE - m : m < 0 ? -(MATE_SCORE - Math.abs(m)) : 0;
      } else {
        secondCpWhite = whiteToMove ? s.scoreCpStm : -s.scoreCpStm;
      }
    }

    const toSan = (uci: string | undefined): string | undefined => {
      if (!uci || uci.length < 4) return undefined;
      try {
        const c = new Chess(fen);
        const mv = c.move({
          from: uci.slice(0, 2),
          to: uci.slice(2, 4),
          promotion: uci.length > 4 ? (uci[4] as "q" | "r" | "b" | "n") : undefined,
        });
        return mv.san;
      } catch {
        return undefined;
      }
    };

    return {
      scoreCpWhite,
      mateInWhite,
      depthReached: info.depth,
      bestMoveUci: bestmoveUci,
      bestMoveSan: toSan(bestmoveUci),
      secondBestUci: second.info?.pvUci[0],
      secondBestSan: toSan(second.info?.pvUci[0]),
      secondBestCpWhite: secondCpWhite,
      engineName: this.engineName,
    };
  }

  /** Cierra el proceso con elegancia (quit → kill de respaldo). */
  terminate(): void {
    const c = this.child;
    if (!c) return;
    this.child = null;
    this.waiters = [];
    this.infoListener = null;
    try {
      c.stdin.write("quit\n");
    } catch {
      /* ya muerto */
    }
    setTimeout(() => {
      if (c.exitCode == null) c.kill("SIGKILL");
    }, 500);
  }

  /** Mata el proceso (tras un timeout de búsqueda, p. ej.). */
  kill(): void {
    const c = this.child;
    this.child = null;
    this.waiters = [];
    this.infoListener = null;
    if (c && c.exitCode == null) c.kill("SIGKILL");
  }

  // ---------------------------- internals ----------------------------

  private send(cmd: string): void {
    if (!this.child) throw new Error("El motor no está en marcha.");
    this.child.stdin.write(cmd + "\n");
  }

  /** Espera la próxima línea que coincida con el patrón (con timeout). */
  private waitLine(pattern: RegExp, timeoutMs: number): Promise<RegExpMatchArray | null> {
    return new Promise((resolve, reject) => {
      const waiter: Waiter = { pattern, resolve };
      this.waiters.push(waiter);
      const t = setTimeout(() => {
        const i = this.waiters.indexOf(waiter);
        if (i !== -1) this.waiters.splice(i, 1);
        reject(new Error(`El motor no respondió «${pattern}» en ${timeoutMs} ms.`));
      }, timeoutMs);
      const origResolve = resolve;
      waiter.resolve = (m) => {
        clearTimeout(t);
        origResolve(m);
      };
    });
  }

  private onData(chunk: string): void {
    this.buffer += chunk;
    let idx: number;
    while ((idx = this.buffer.indexOf("\n")) !== -1) {
      const line = this.buffer.slice(0, idx).trim();
      this.buffer = this.buffer.slice(idx + 1);
      if (!line) continue;

      // Nombre EXACTO del motor (se registra en cuanto aparece)
      const nameMatch = line.match(/^id name\s+(.+)$/);
      if (nameMatch) this.engineName = nameMatch[1].trim();

      // ¿Algún waitor esperaba esta línea? (FIFO)
      for (let i = 0; i < this.waiters.length; i++) {
        const m = line.match(this.waiters[i].pattern);
        if (m) {
          const w = this.waiters.splice(i, 1)[0];
          w.resolve(m);
          break;
        }
      }

      // Recogida de líneas info de la búsqueda en curso
      if (this.infoListener && /^info\s/.test(line)) this.infoListener(line);
    }
  }
}

/**
 * Validación previa de FEN antes de enviarlo al motor. Stockfish 19 termina
 * el proceso (exit 1) ante FEN inválidos («More than 32 pieces…»), así que
 * las posiciones sospechosas se detectan AQUÍ y jamás llegan al motor: el
 * proceso sobrevive y el llamador marca la posición como fallida.
 */
export function validateFenBasic(fen: string): string | null {
  const board = fen.split(" ")[0] ?? "";
  const rows = board.split("/");
  if (rows.length !== 8) return "El FEN no tiene 8 filas.";
  let pieces = 0;
  let whiteKings = 0;
  let blackKings = 0;
  for (let r = 0; r < 8; r++) {
    let file = 0;
    for (const ch of rows[r]) {
      if (/\d/.test(ch)) file += parseInt(ch, 10);
      else if ("pnbrqkPNBRQK".includes(ch)) {
        pieces++;
        file++;
        if (ch === "K") whiteKings++;
        if (ch === "k") blackKings++;
        if ((ch === "P" || ch === "p") && (r === 0 || r === 7)) return "Peón en primera/última fila.";
      } else if (/[a-zA-Z]/.test(ch)) {
        return `Carácter no válido en el tablero: "${ch}".`;
      } else {
        return `Carácter inesperado en el FEN: "${ch}".`;
      }
      if (file > 8) return "Una fila del FEN tiene más de 8 columnas.";
    }
    if (file !== 8) return "Una fila del FEN no suma 8 columnas.";
  }
  if (pieces > 32) return `Más de 32 piezas en el tablero (${pieces}).`;
  if (whiteKings !== 1) return `El rey blanco aparece ${whiteKings} veces.`;
  if (blackKings !== 1) return `El rey negro aparece ${blackKings} veces.`;
  return null;
}

/** Extrae los datos de una línea `info … multipv K … score … pv …`. */
export function parseInfoLine(line: string): InfoLine | null {
  if (!/^info\s/.test(line)) return null;
  if (/\b(lowerbound|upperbound|string)\b/.test(line)) return null;
  const depth = Number(line.match(/\bdepth\s+(\d+)\b/)?.[1] ?? NaN);
  const multipv = Number(line.match(/\bmultipv\s+(\d+)\b/)?.[1] ?? 1);
  const scoreMatch = line.match(/\bscore\s+(cp|mate)\s+(-?\d+)\b/);
  if (!Number.isFinite(depth) || !scoreMatch) return null;
  const pvPart = line.match(/\bpv\s+(.+)$/)?.[1];
  const pvUci = pvPart ? pvPart.trim().split(/\s+/) : [];
  let scoreCpStm: number;
  let mateStm: number | undefined;
  if (scoreMatch[1] === "mate") {
    mateStm = parseInt(scoreMatch[2], 10);
    // cp equivalente desde la perspectiva del bando al turno
    const n = Math.abs(mateStm);
    scoreCpStm = mateStm > 0 ? MATE_SCORE - n : -(MATE_SCORE - n);
  } else {
    scoreCpStm = parseInt(scoreMatch[2], 10);
  }
  return { depth, multipv, scoreCpStm, mateStm, pvUci };
}
