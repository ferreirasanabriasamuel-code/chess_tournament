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

/** Peón de ajedrez minimalista en estilo de línea. */
export function PawnGlyph({ size = 26, strokeWidth = 2 }: { size?: number; strokeWidth?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="5" r="2.5" />
      <path d="M9.5 8.5h5l.5 3.5 2.5 5H6.5l2.5-5 .5-3.5Z" />
      <path d="M8 17h8l1.5 4h-11L8 17Z" />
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
