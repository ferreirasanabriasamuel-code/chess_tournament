// ---------------------------------------------------------------------------
// Tablero de ajedrez (presentación pura, controlado por FEN)
// - Casillas planas estilo Chesserly: #C9C6BD claras / #61615C oscuras.
// - Coordenadas dentro de las casillas de borde.
// - Resalte de última jugada y de rey en jaque.
// - Orientación configurable (blancas/negras abajo).
// - Piezas cburnett (SVG) — atribución en README.
// ---------------------------------------------------------------------------

import { ClassificationBadge } from "./ClassificationBadge";
import type { ClassificationKey } from "@/lib/pgn/classifications";

const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"];
const RANKS = ["1", "2", "3", "4", "5", "6", "7", "8"];

// Prefijo de rutas estáticas (basePath del build de GitHub Pages; vacío en
// el sitio Node normal). Se inyecta en compilación desde next.config.ts.
const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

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
  /** Clase adicional del contenedor. */
  className?: string;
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

export function Board({ fen, lastMove, checkSquare, moveClassification, bestMove, orientation = "white", className = "" }: BoardProps) {
  const pieces = piecesFromFen(fen)

  // Casillas en orden de renderizado (64) según orientación
  const squares: { square: string; light: boolean }[] = []
  const fileOrder = orientation === "white" ? FILES : [...FILES].reverse()
  const rankOrder = orientation === "white" ? [...RANKS].reverse() : RANKS
  for (const rank of rankOrder) {
    for (const file of fileOrder) {
      const light = (FILES.indexOf(file) + parseInt(rank, 10)) % 2 === 1
      squares.push({ square: `${file}${rank}`, light })
    }
  }

  const lastFrom = lastMove?.from
  const lastTo = lastMove?.to

  return (
    <div
      className={`relative w-full select-none overflow-hidden rounded-xl border border-line ${className}`}
      style={{ aspectRatio: "1 / 1" }}
      role="img"
      aria-label="Tablero de ajedrez"
    >
      <div className="grid h-full w-full grid-cols-8 grid-rows-8">
        {squares.map(({ square, light }) => {
          const piece = pieces.get(square)
          const isLast = square === lastFrom || square === lastTo
          const isCheck = square === checkSquare
          const showFile = rankOrder[7] === square[1] // última fila renderizada
          const showRank = fileOrder[0] === square[0] // primera columna renderizada
          return (
            <div
              key={square}
              className="relative"
              style={{ backgroundColor: light ? "#C9C6BD" : "#61615C" }}
              data-square={square}
            >
              {isLast ? (
                <div aria-hidden="true" className="absolute inset-0" style={{ backgroundColor: "rgba(134,182,86,0.40)" }} />
              ) : null}
              {isCheck ? (
                <div aria-hidden="true" className="absolute inset-0" style={{ backgroundColor: "rgba(229,72,77,0.45)" }} />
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
              {piece ? (() => {
                const isMovingPiece = Boolean(lastMove && square === lastTo);
                const fromFile = lastMove ? FILES.indexOf(lastMove.from[0]) : 0;
                const fromRank = lastMove ? Number(lastMove.from[1]) : 1;
                const toFile = lastMove ? FILES.indexOf(lastMove.to[0]) : 0;
                const toRank = lastMove ? Number(lastMove.to[1]) : 1;
                const fromX = orientation === "white" ? fromFile : 7 - fromFile;
                const toX = orientation === "white" ? toFile : 7 - toFile;
                const fromY = orientation === "white" ? 8 - fromRank : fromRank - 1;
                const toY = orientation === "white" ? 8 - toRank : toRank - 1;
                const moveStyle = isMovingPiece ? {
                  "--ct-piece-from-x": `${(fromX - toX) * 100}%`,
                  "--ct-piece-from-y": `${(fromY - toY) * 100}%`,
                  animation: "ct-piece-move 190ms cubic-bezier(0.2, 0.75, 0.25, 1) both",
                } as React.CSSProperties : undefined;
                return (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={isMovingPiece ? `${piece}-${lastMove?.from}-${lastMove?.to}` : square}
                    src={`${BASE_PATH}/pieces/${piece}.svg`}
                    alt=""
                    draggable={false}
                    className="absolute inset-[4%] h-[92%] w-[92%] object-contain"
                    style={moveStyle}
                  />
                );
              })() : null}
              {moveClassification && square === lastTo ? (
                <div className="absolute right-[3%] top-[3%] z-20 drop-shadow-md">
                  <ClassificationBadge classification={moveClassification} size="md" withTitle />
                </div>
              ) : null}
            </div>
          )
        })}
      </div>
      {bestMove && bestMove.from.length === 2 && bestMove.to.length === 2 ? (() => {
        const center = (square: string) => {
          const file = FILES.indexOf(square[0]);
          const rank = Number(square[1]);
          const xIndex = orientation === "white" ? file : 7 - file;
          const yIndex = orientation === "white" ? 8 - rank : rank - 1;
          return { x: xIndex * 100 + 50, y: yIndex * 100 + 50 };
        };
        const from = center(bestMove.from);
        const to = center(bestMove.to);
        const dx = to.x - from.x;
        const dy = to.y - from.y;
        const length = Math.hypot(dx, dy) || 1;
        const ux = dx / length;
        const uy = dy / length;
        return (
          <svg aria-label={`Mejor jugada del motor: ${bestMove.from} a ${bestMove.to}`} className="pointer-events-none absolute inset-0 z-10 h-full w-full" viewBox="0 0 800 800" preserveAspectRatio="none">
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
  )
}
