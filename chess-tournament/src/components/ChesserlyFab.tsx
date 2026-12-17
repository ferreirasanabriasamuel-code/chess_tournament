// ---------------------------------------------------------------------------
// Botón flotante de acceso a Chesserly (herramienta externa de análisis).
// Únicamente ENLAZA a la web de Chesserly: no envía datos de partidas ni
// existe integración entre ambas plataformas (ver DESIGN.md §17).
//
// Diseño: cuadrado 48×48 con esquinas redondeadas (12px), solo icono de
// caballo (sin texto visible), ámbar reservado de la marca. El tamaño
// táctil de 48px es cómodo en móvil y el z-index lo mantiene por debajo
// de la barra superior y del menú desplegable.
// ---------------------------------------------------------------------------

export const CHESSERLY_URL = "https://chesserly.blitzo.workers.dev/";

/** Caballo de ajedrez minimalista (línea, estilo Lucide ISC; mismo icono
 *  que el acceso a «Aperturas» para mantener un único lenguaje visual). */
export function KnightGlyph({ size = 26, strokeWidth = 2 }: { size?: number; strokeWidth?: number }) {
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
      <path d="M5 20a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v1a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1z" />
      <path d="M16.5 18c1-2 2.5-5 2.5-9a7 7 0 0 0-7-7H6.635a1 1 0 0 0-.768 1.64L7 5l-2.32 5.802a2 2 0 0 0 .95 2.526l2.87 1.456" />
      <path d="m15 5 1.425-1.425" />
      <path d="m17 8 1.53-1.53" />
      <path d="M9.713 12.185 7 18" />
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
      <KnightGlyph size={26} />
    </a>
  );
}
