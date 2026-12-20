// ---------------------------------------------------------------------------
// Constantes del análisis compartidas entre el navegador (para mostrar la
// planificación del análisis en el panel) y el worker (engine.ts). Este
// módulo NO importa nada de Node: puede entrar en el bundle del cliente.
// La implementación real del motor vive en engine.ts (solo servidor/worker).
// ---------------------------------------------------------------------------

/** Profundidad fija del análisis (especificación: «go depth 10»). */
export const ANALYSIS_DEPTH = 10;
/** Versión EXACTA del paquete oficial que instala el worker si falta. */
export const STOCKFISH_PACKAGE_SPEC = "stockfish@19.0.2";
