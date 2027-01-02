"use client";

// ---------------------------------------------------------------------------
// Tablero de ajedrez (componente cliente, controlado por FEN)
//
// Sistema de animación replicado de Chesserly (chesserly.blitzo.workers.dev),
// medido sobre su bundle real:
//
//  - Las piezas viven en una capa absoluta (12.5% por casilla) y se
//    desplazan con `transition: transform` + duración POR DISTANCIA:
//    180ms × min(1.45, 0.8 + 0.09·√distancia) → 160ms (1 casilla),
//    225ms (caballo), 252ms (7 casillas).
//  - Al moverse, la pieza se eleva (ct-lift: translateY −6% + scale 1.07).
//  - Captura: la pieza capturada se encoge a 55% y se desvanece (200ms);
//    la capturadora aterriza con rebote squash & stretch (ct-land).
//  - Enroque: rey y torre se deslizan a la vez (así navega Chesserly).
//  - Promoción: el peón llega y "morfología" con un salto elástico
//    (ct-morph, 360ms) 20ms después de aterrizar.
//  - Navegación: diff de posiciones — las piezas coincidentes por
//    color+tipo se emparejan por distancia cercana y se deslizan; las
//    piezas nuevas aparecen en cascada (ct-spawn, 14ms por pieza); las
//    que desaparecen se desvanecen como capturadas.
//  - Rey en jaque: círculo rojo de gradiente radial que late (1.2s).
//  - Insignia de clasificación sobre la casilla destino: 50% de la
//    casilla, anclada a la esquina superior derecha (translate 30% −30%),
//    con pop de entrada de 240ms — como en Chesserly.
//
// Este componente es el ÚNICO punto donde se animan las piezas: da igual
// si el cambio de posición llega del autoplay, del teclado, de un clic en
// el historial o de los botones — solo reacciona al FEN, por lo que nunca
// se duplica una animación.
// ---------------------------------------------------------------------------

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { BADGE_ICON_PATHS, BADGE_ICON_SCALE, mixColor } from "./ClassificationBadge";
import { CLASSIFICATIONS, type ClassificationKey } from "@/lib/pgn/classifications";

// Efecto de maquetación seguro en SSR: en el servidor es useEffect (no-op)
// y en el cliente useLayoutEffect (antes del primer paint, sin parpadeo).
const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"];
const RANKS = ["1", "2", "3", "4", "5", "6", "7", "8"];

// Prefijo de rutas estáticas (basePath del build de GitHub Pages; vacío en
// el sitio Node normal). Se inyecta en compilación desde next.config.ts.
const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

// --- Parámetros medidos en Chesserly --------------------------------------
const MOVE_BASE_MS = 180; // duración base del deslizamiento
const LIFT_CLEAR_MS = 90; // margen tras el que se retira la bandera moving
const LAND_CLEAR_MS = 120; // margen para retirar la bandera land
const CAPTURE_REMOVE_MS = 240; // retiro del DOM de la pieza capturada
const SPAWN_HOLD_MS = 460; // vida de la bandera spawn (animación 320ms)
const SPAWN_STAGGER_MS = 14; // cascada entre piezas que aparecen
const MORPH_DELAY_MS = 20; // espera tras aterrizar para morfear (promoción)
const MORPH_MS = 360; // duración del pop de promoción

export interface BoardProps {
  fen: string;
  /** Última media-jugada: casillas origen y destino para el resalte. */
  lastMove?: { from: string; to: string } | null;
  /** Casilla del rey en jaque para el resalte rojo. */
  checkSquare?: string | null;
  /** Clasificación de la jugada activa, mostrada sobre su casilla de destino. */
  moveClassification?: ClassificationKey | null;
  /** Mejor jugada del motor en UCI (origen + destino), si difiere de la jugada realizada. */
  bestMove?: { from: string; to: string } | null;
  /** Orientación del tablero. */
  orientation?: "white" | "black";
  /** Interacción opcional para partidas jugables. */
  onSquareClick?: (square: string) => void;
  selectedSquare?: string | null;
  legalTargets?: string[];
  /** Clase adicional del contenedor. */
  className?: string;
  /** Animar la carga inicial con la cascada de aparición (estilo Chesserly).
   *  Por defecto se desactiva: los mini-tableros estáticos (tarjetas de
   *  jugadas destacadas) no deben animarse al entrar en pantalla. */
  initialSpawn?: boolean;
}

/** Pieza del FEN tal cual: casilla + código "wK"/"bP". */
interface FenPiece {
  square: string;
  color: "w" | "b";
  type: string; // PNBRQK
}

/** Estado de una pieza visible en el tablero (con su animación). */
interface PieceView {
  id: number;
  square: string; // casilla lógica actual (la visual se deriva de aquí)
  color: "w" | "b";
  type: string;
  moving: boolean;
  land: boolean;
  captured: boolean;
  spawn: boolean;
  spawnDelay: number;
  pop: boolean;
  ms: number;
}

/** Extrae la colocación de piezas (mapa casilla → "wK", "bP", …) de un FEN. */
export function piecesFromFen(fen: string): Map<string, string> {
  const map = new Map<string, string>()
  const board = fen.split(" ")[0]
  if (!board || !board.includes("/")) return map
  const rows = board.split("/")
  for (let r = 0; r < 8; r++) {
    const row = rows[r]
    if (!row) continue
    let file = 0
    for (const ch of row) {
      if (/\d/.test(ch)) {
        file += parseInt(ch, 10)
      } else if (file < 8) {
        const color = ch === ch.toUpperCase() ? "w" : "b"
        map.set(`${FILES[file]}${8 - r}`, `${color}${ch.toUpperCase()}`)
        file++
      }
    }
  }
  return map
}

/** Lista plana de piezas de un FEN. */
function fenPieceList(fen: string): FenPiece[] {
  const out: FenPiece[] = [];
  for (const [square, code] of piecesFromFen(fen)) {
    out.push({ square, color: code[0] as "w" | "b", type: code[1] });
  }
  return out;
}

/** Distancia al cuadrado entre dos casillas (en casillas). */
function dist2(a: string, b: string): number {
  const df = FILES.indexOf(a[0]) - FILES.indexOf(b[0]);
  const dr = Number(a[1]) - Number(b[1]);
  return df * df + dr * dr;
}

/** Duración del deslizamiento según la distancia (fórmula de Chesserly). */
function moveDuration(from: string, to: string): number {
  if (from === to) return MOVE_BASE_MS;
  return Math.round(MOVE_BASE_MS * Math.min(1.45, 0.8 + 0.09 * Math.sqrt(dist2(from, to))));
}

let nextPieceId = 1;

/** Vistas iniciales (sin animación) para un FEN dado. */
function initialViews(fen: string): PieceView[] {
  return fenPieceList(fen).map((p) => ({
    id: nextPieceId++,
    square: p.square,
    color: p.color,
    type: p.type,
    moving: false,
    land: false,
    captured: false,
    spawn: false,
    spawnDelay: 0,
    pop: false,
    ms: MOVE_BASE_MS,
  }));
}

/**
 * Diff entre las vistas actuales y la posición destino — el corazón del
 * sistema, equivalente a la función `st` de Chesserly. Exportado para poder
 * verificarlo con pruebas directas (scripts/test-board-diff.ts).
 *  1. Coincidencia exacta (misma casilla+color+tipo) → pieza estática.
 *  2. Desaparecidas vs. nuevas: emparejadas por color+tipo y distancia
 *     mínima; si el tipo cambia y la nueva es Q/R/B/N en la última fila
 *     con un peón propio a ≤√2 → promoción (se mueve y morfea).
 *  3. Si otra pieza desaparecida ocupaba la casilla destino → captura:
 *     quien llega rebota (land) y la víctima se desvanece.
 *  4. Nuevas sin pareja → aparecen en cascada (spawn).
 *  5. Desaparecidas sin pareja → se desvanecen (captured).
 */
export function diffViews(
  prev: PieceView[],
  fen: string
): { views: PieceView[]; morphs: Array<{ id: number; type: string; at: number }> } {
  const target = fenPieceList(fen);
  const morphs: Array<{ id: number; type: string; at: number }> = [];

  // Las piezas que aún se estaban desvaneciendo se arrastran tal cual:
  // su animación de captura continúa y se retiran con su propio temporizador.
  const fading = prev.filter((p) => p.captured);
  const live = prev.filter((p) => !p.captured);

  const views: PieceView[] = [];
  const used = new Set<number>();

  // 1) Coincidencias exactas. Igual que Chesserly, solo se limpian spawn
  // y pop: una pieza que aún se está moviendo conserva su bandera (y su
  // temporizador se reprograma en el efecto) para no cortar la animación.
  const pending: FenPiece[] = [];
  for (const t of target) {
    const m = live.find(
      (p) => !used.has(p.id) && p.square === t.square && p.color === t.color && p.type === t.type
    );
    if (m) {
      used.add(m.id);
      views.push({ ...m, spawn: false, pop: false, captured: false, spawnDelay: 0 });
    } else {
      pending.push(t);
    }
  }

  // Piezas desaparecidas sin coincidencia exacta
  const gone = live.filter((p) => !used.has(p.id));

  // 2) Emparejar nuevas con desaparecidas
  const taken = new Set<number>();
  for (const t of pending) {
    // Candidatas del mismo color y tipo
    let candidates = gone.filter((g) => !taken.has(g.id) && g.color === t.color && g.type === t.type);
    let isPromotion = false;

    // Promoción: Q/R/B/N en última fila con peón propio cerca
    if (candidates.length === 0 && "qrbn".includes(t.type.toLowerCase())) {
      const lastRank = t.color === "w" ? "8" : "1";
      if (t.square[1] === lastRank) {
        candidates = gone.filter(
          (g) => !taken.has(g.id) && g.color === t.color && g.type.toUpperCase() === "P" && dist2(g.square, t.square) <= 2
        );
        isPromotion = candidates.length > 0;
      }
    }

    if (candidates.length > 0) {
      candidates.sort((a, b) => dist2(a.square, t.square) - dist2(b.square, t.square));
      const src = candidates[0];
      taken.add(src.id);
      used.add(src.id);

      const ms = moveDuration(src.square, t.square);
      // Captura: otra pieza desaparecida ocupaba la casilla destino.
      const isCapture = gone.some((g) => !taken.has(g.id) && g.square === t.square);

      const view: PieceView = {
        ...src,
        square: t.square,
        type: src.type, // el tipo cambia al morfear (promoción)
        moving: true,
        land: isCapture,
        captured: false,
        spawn: false,
        spawnDelay: 0,
        pop: false,
        ms,
      };
      views.push(view);

      if (isPromotion) {
        morphs.push({ id: src.id, type: t.type.toUpperCase(), at: ms + MORPH_DELAY_MS });
      }
    } else {
      // 4) Pieza nueva: aparece en cascada
      const delay = views.filter((v) => v.spawn).length * SPAWN_STAGGER_MS;
      views.push({
        id: nextPieceId++,
        square: t.square,
        color: t.color,
        type: t.type,
        moving: false,
        land: false,
        captured: false,
        spawn: true,
        spawnDelay: delay,
        pop: false,
        ms: MOVE_BASE_MS,
      });
    }
  }

  // 5) Desaparecidas sin pareja: se desvanecen como capturadas
  for (const g of gone) {
    if (used.has(g.id)) continue;
    const view: PieceView = { ...g, captured: true, moving: false, land: false, spawn: false, pop: false };
    views.push(view);
  }

  // Las que seguían desvaneciéndose de antes también se retiran de nuevo
  // (su temporizador anterior quedó cancelado por el nuevo diff).
  const all = [...views, ...fading];

  return { views: all, morphs };
}

/** Coordenadas de render (x: columna, y: fila, 0–7) según orientación. */
function renderPos(square: string, orientation: "white" | "black"): { x: number; y: number } {
  const f = FILES.indexOf(square[0]);
  const r = Number(square[1]);
  return {
    x: orientation === "white" ? f : 7 - f,
    y: orientation === "white" ? 8 - r : r - 1,
  };
}

/** Insignia de clasificación en SVG fluido (50% de la casilla), estilo Chesserly. */
function BoardBadge({ classification, gradientId }: { classification: ClassificationKey; gradientId: string }) {
  const meta = CLASSIFICATIONS[classification];
  if (!meta) return null;

  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      style={{ display: "block", width: "100%", height: "100%", filter: "none" }}
    >
      <defs>
        <radialGradient id={gradientId} cx="32%" cy="26%" r="80%">
          <stop offset="0%" stopColor={mixColor(meta.color, 0.45)} />
          <stop offset="48%" stopColor={meta.color} />
          <stop offset="100%" stopColor={mixColor(meta.color, -0.38)} />
        </radialGradient>
        <clipPath id={`${gradientId}-clip`}>
          <circle cx="12" cy="12" r="11.2" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${gradientId}-clip)`}>
        <circle cx="12" cy="12" r="11.4" fill={`url(#${gradientId})`} />
        <ellipse cx="12" cy="5" rx="8.2" ry="5.2" fill="rgba(255,255,255,0.20)" />
      </g>
      {meta.mark.kind === "text" ? (
        <text
          x="12"
          y="12.6"
          textAnchor="middle"
          dominantBaseline="middle"
          fontSize={meta.mark.text.length > 1 ? 11.8 : 14}
          fontWeight="900"
          fontFamily="ui-rounded, system-ui, sans-serif"
          fill="#fff"
          letterSpacing={meta.mark.text.length > 1 ? "0.35" : "0"}
        >
          {meta.mark.text}
        </text>
      ) : meta.mark.kind === "icon" ? (
        <g transform={`translate(12 12) scale(${BADGE_ICON_SCALE[meta.mark.icon]}) translate(-12 -12)`}>
          <path
            d={BADGE_ICON_PATHS[meta.mark.icon]}
            fill="none"
            stroke="#fff"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      ) : null}
    </svg>
  );
}

export function Board({
  fen,
  lastMove,
  checkSquare,
  moveClassification,
  bestMove,
  orientation = "white",
  onSquareClick,
  selectedSquare,
  legalTargets = [],
  className = "",
  initialSpawn = false,
}: BoardProps) {
  const [pieces, setPieces] = useState<PieceView[]>(() => initialViews(fen));
  // Referencia siempre fresca de las piezas para el diff (los efectos solo
  // dependen del FEN; leer el estado directamente provocaría re-ejecuciones).
  // Se sincroniza en un efecto propio declarado ANTES del diff: así, cuando
  // cambia el FEN, la referencia ya contiene las piezas más recientes.
  const piecesRef = useRef(pieces);
  useEffect(() => {
    piecesRef.current = pieces;
  }, [pieces]);
  const prevFenRef = useRef(fen);
  // Temporizadores activos (limpieza de banderas y retiros del DOM).
  const timersRef = useRef<Array<{ t: ReturnType<typeof setTimeout> }>>([]);
  const spawnDoneRef = useRef(!initialSpawn);

  const schedule = (fn: () => void, ms: number) => {
    const t = setTimeout(() => {
      fn();
      timersRef.current = timersRef.current.filter((x) => x.t !== t);
    }, ms);
    timersRef.current.push({ t });
  };
  const clearTimers = () => {
    for (const { t } of timersRef.current) clearTimeout(t);
    timersRef.current = [];
  };

  // Carga inicial: cascada de aparición (solo si se pide; antes del primer
  // paint para que no parpadee la posición ya renderizada por el servidor).
  useIsomorphicLayoutEffect(() => {
    if (spawnDoneRef.current) return;
    spawnDoneRef.current = true;
    const views = initialViews(fen).map((v, i) => ({ ...v, spawn: true, spawnDelay: i * SPAWN_STAGGER_MS }));
    setPieces(views);
    for (const v of views) {
      schedule(() => {
        setPieces((ps) => ps.map((p) => (p.id === v.id ? { ...p, spawn: false } : p)));
      }, SPAWN_HOLD_MS + v.spawnDelay);
    }
  }, []);

  // Diff de posición al cambiar el FEN: aquí (y solo aquí) se anima.
  useEffect(() => {
    if (prevFenRef.current === fen) return;
    prevFenRef.current = fen;
    clearTimers();

    const { views, morphs } = diffViews(piecesRef.current, fen);
    setPieces(views);

    for (const v of views) {
      if (v.moving) {
        schedule(() => {
          setPieces((ps) => ps.map((p) => (p.id === v.id ? { ...p, moving: false } : p)));
        }, v.ms + LIFT_CLEAR_MS);
      }
      if (v.land) {
        schedule(() => {
          setPieces((ps) => ps.map((p) => (p.id === v.id ? { ...p, land: false } : p)));
        }, v.ms + LAND_CLEAR_MS);
      }
      if (v.spawn) {
        schedule(() => {
          setPieces((ps) => ps.map((p) => (p.id === v.id ? { ...p, spawn: false } : p)));
        }, SPAWN_HOLD_MS + v.spawnDelay);
      }
      if (v.captured) {
        schedule(() => {
          setPieces((ps) => ps.filter((p) => p.id !== v.id));
        }, CAPTURE_REMOVE_MS);
      }
    }

    // Promociones: el peón llegó; cambia de tipo con un salto.
    for (const m of morphs) {
      schedule(() => {
        setPieces((ps) => ps.map((p) => (p.id === m.id ? { ...p, type: m.type, pop: true } : p)));
        schedule(() => {
          setPieces((ps) => ps.map((p) => (p.id === m.id ? { ...p, pop: false } : p)));
        }, MORPH_MS);
      }, m.at);
    }
  }, [fen]);

  // Limpieza al desmontar.
  useEffect(() => () => clearTimers(), []);

  // Casillas en orden de renderizado (64) según orientación
  const squares: { square: string; light: boolean }[] = [];
  const fileOrder = orientation === "white" ? FILES : [...FILES].reverse();
  const rankOrder = orientation === "white" ? [...RANKS].reverse() : RANKS;
  for (const rank of rankOrder) {
    for (const file of fileOrder) {
      // Patrón estándar: a1 oscura; d1 (dama blanca) clara;
      // d8 (dama negra) oscura. La orientación solo invierte el orden visual.
      const fileIndex = FILES.indexOf(file);
      const rankIndex = Number(rank) - 1;
      const light = (fileIndex + rankIndex) % 2 === 1;
      squares.push({ square: `${file}${rank}`, light });
    }
  }

  const lastFrom = lastMove?.from;
  const lastTo = lastMove?.to;
  const selectedPieceColor = selectedSquare ? pieces.find((piece) => piece.square === selectedSquare && !piece.captured)?.color : null;
  const badgeGradientId = `ct-badge-grad-${moveClassification ?? "none"}`;

  return (
    <div
      className={`relative w-full select-none overflow-visible rounded-xl border border-line ${className}`}
      style={{ aspectRatio: "1 / 1" }}
      role={onSquareClick ? "group" : "img"}
      aria-label="Tablero de ajedrez"
    >
      <div className="absolute inset-0 overflow-hidden rounded-xl">
      {/* Capa de casillas: colores, coordenadas, resaltes */}
      <div className="grid h-full w-full grid-cols-8 grid-rows-8">
        {squares.map(({ square, light }) => {
          const isLast = square === lastFrom || square === lastTo;
          const isCheck = square === checkSquare;
          const showFile = rankOrder[7] === square[1] // última fila renderizada
          const showRank = fileOrder[0] === square[0] // primera columna renderizada
          return (
            <button
              key={square}
              type="button"
              tabIndex={onSquareClick ? 0 : -1}
              aria-label={square}
              aria-pressed={selectedSquare === square}
              onClick={onSquareClick ? () => onSquareClick(square) : undefined}
              className="relative block min-w-0 p-0 text-left focus-visible:z-20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
              style={{ backgroundColor: light ? "#C9C6BD" : "#61615C", cursor: onSquareClick ? "pointer" : "default" }}
              data-square={square}
            >
              {selectedSquare === square ? <div aria-hidden="true" className="absolute inset-0 z-[1]" style={{ backgroundColor: "rgba(250,204,21,0.42)" }} /> : null}
              {legalTargets.includes(square) && !pieces.some((piece) => piece.square === square && !piece.captured) ? <div aria-hidden="true" className="absolute inset-0 z-[2] flex items-center justify-center"><span className="h-[24%] w-[24%] rounded-full bg-[#166534]/65" /></div> : null}
              {isLast ? (
                <div aria-hidden="true" className="absolute inset-0" style={{ backgroundColor: "rgba(134,182,86,0.40)" }} />
              ) : null}
              {isCheck ? (
                <div aria-hidden="true" className="ct-check-pulse absolute inset-0" />
              ) : null}
              {showFile ? (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-0.5 right-1 text-[10.5px] font-bold leading-none"
                  style={{ color: light ? "#55554F" : "#D6D3CB" }}
                >
                  {square[0]}
                </span>
              ) : null}
              {showRank ? (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-1 top-1 text-[10.5px] font-bold leading-none"
                  style={{ color: light ? "#55554F" : "#D6D3CB" }}
                >
                  {square[1]}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Capa de piezas: cada una se desliza entre casillas con transform */}
      <div className="pointer-events-none absolute inset-0">
        {pieces.map((p) => {
          const { x, y } = renderPos(p.square, orientation);
          const cls = [
            "ct-piece",
            p.moving ? "ct-piece-moving" : "",
            p.land ? "ct-piece-land" : "",
            p.captured ? "ct-piece-captured" : "",
            p.spawn ? "ct-piece-spawn" : "",
            p.pop ? "ct-piece-pop" : "",
          ]
            .filter(Boolean)
            .join(" ");
          const style: React.CSSProperties = {
            transform: `translate(${x * 100}%, ${y * 100}%)`,
            zIndex: p.captured ? 5 : p.moving ? 30 : 10,
            ["--ct-move-ms" as keyof React.CSSProperties]: `${p.ms}ms`,
          };
          if (p.spawn) {
            (style as Record<string, string>)["--ct-spawn-delay"] = `${p.spawnDelay}ms`;
          }
          return (
            <div key={p.id} className={cls} style={style}>
              <div className="ct-piece-inner">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`${BASE_PATH}/pieces/staunty/${p.color}${p.type}.svg?v=20261228-staunty1`} alt="" draggable={false} />
              </div>
              {legalTargets.includes(p.square) && selectedPieceColor && p.color !== selectedPieceColor && !p.captured ? (
                <span aria-hidden="true" className="pointer-events-none absolute inset-[5%] z-[2] rounded-full border-[4px] border-[#166534]/75 bg-[#166534]/15 shadow-[0_0_0_1px_rgba(0,0,0,0.18)]" />
              ) : null}
            </div>
          );
        })}
      </div>

      {/* Flecha de la mejor jugada del motor (encima de las piezas quietas) */}
      {bestMove && bestMove.from.length === 2 && bestMove.to.length === 2 ? (() => {
        const center = (square: string) => {
          const { x, y } = renderPos(square, orientation);
          return { x: x * 100 + 50, y: y * 100 + 50 };
        };
        const from = center(bestMove.from);
        const to = center(bestMove.to);
        const dx = to.x - from.x;
        const dy = to.y - from.y;
        const length = Math.hypot(dx, dy) || 1;
        const ux = dx / length;
        const uy = dy / length;
        return (
          <svg aria-label={`Mejor jugada del motor: ${bestMove.from} a ${bestMove.to}`} className="pointer-events-none absolute inset-0 z-[15] h-full w-full" viewBox="0 0 800 800" preserveAspectRatio="none">
            <defs>
              <marker id="engine-best-arrow" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto" markerUnits="strokeWidth">
                <path d="M0,0 L5,2.5 L0,5 Z" fill="#8BC34A" />
              </marker>
            </defs>
            <line x1={from.x + ux * 25} y1={from.y + uy * 25} x2={to.x - ux * 30} y2={to.y - uy * 30} stroke="#8BC34A" strokeWidth="15" strokeLinecap="round" opacity="0.72" markerEnd="url(#engine-best-arrow)" />
          </svg>
        );
      })() : null}

      </div>

      {/* Insignia de clasificación sobre la casilla destino (esquina sup. der.,
          50% de la casilla, con pop de entrada — como Chesserly) */}
      {moveClassification && lastTo && /^[a-h][1-8]$/.test(lastTo) ? (() => {
        const { x, y } = renderPos(lastTo, orientation);
        const meta = CLASSIFICATIONS[moveClassification];
        return (
          <div
            key={`${lastTo}-${moveClassification}`}
            className="ct-badge-pop pointer-events-none absolute z-[45]"
            style={{
              left: `${x * 12.5}%`,
              top: `${y * 12.5}%`,
              width: "12.5%",
              height: "12.5%",
            }}
            role="img"
            aria-label={meta ? `${meta.label}: ${meta.description}` : undefined}
            title={meta ? `${meta.label} — ${meta.description}` : undefined}
          >
            <div
              style={{
                position: "absolute",
                right: 0,
                top: 0,
                width: "50%",
                height: "50%",
                transform: "translate(30%, -30%)",
              }}
            >
              <BoardBadge classification={moveClassification} gradientId={badgeGradientId} />
            </div>
          </div>
        );
      })() : null}
    </div>
  );
}
