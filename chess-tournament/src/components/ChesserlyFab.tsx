// ---------------------------------------------------------------------------
// Botón flotante de acceso a Chesserly (herramienta externa de análisis).
// Únicamente ENLAZA a la web de Chesserly: no envía datos de partidas ni
// existe integración entre ambas plataformas (ver DESIGN.md §17).
//
// Diseño: cuadrado 48×48 con esquinas redondeadas (12px), solo icono de
// peón (sin texto visible), ámbar reservado de la marca. El tamaño
// táctil de 48px es cómodo en móvil y el z-index lo mantiene por debajo
// de la barra superior y del menú desplegable.
// ---------------------------------------------------------------------------

export const CHESSERLY_URL = "https://chesserly.blitzo.workers.dev/";

/** Peón sólido basado en Material Symbols chess-pawn-2-rounded. */
export function PawnGlyph({ size = 26 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M5.825 22q-.75 0-1.25-.55T4.2 20.175q.425-1.8 1.575-3.225t2.875-2.225q-.8-.725-1.225-1.687T7 11q0-1.35.663-2.5T9.5 6.675q-.25-.375-.375-.8T9 5q0-1.25.875-2.125T12 2t2.125.875T15 5q0 .45-.125.875t-.375.8q1.175.675 1.838 1.825T17 11q0 1.075-.437 2.038t-1.238 1.687q1.725.8 2.875 2.225t1.575 3.225q.175.725-.325 1.275t-1.275.55z" />
    </svg>
  );
}

export function ChesserlyFab() {
  return (
    <a
      href={CHESSERLY_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Abrir Chesserly (se abre en una pestaña nueva)"
      title="Abrir Chesserly"
      className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] right-4 z-20 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-amber text-[#17130a] shadow-[0_6px_18px_rgba(0,0,0,0.35)] transition hover:bg-[#e2b436] active:scale-95 active:bg-[#c99720]"
    >
      <PawnGlyph size={26} />
    </a>
  );
}
