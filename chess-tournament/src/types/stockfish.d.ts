// Declaración de tipos del paquete npm «stockfish» (Stockfish.js, WASM).
// El paquete no incluye tipos: el API que usa la aplicación es mínimo.
declare module "stockfish" {
  /**
   * Resuelve la ruta absoluta del archivo del motor dentro del paquete.
   * @param flavor "full" | "single" | "lite" | "lite-single" | "asm" (o ruta)
   */
  export function findEngine(flavor?: string): string;
  /** Instancia el motor (API Worker-like del paquete; no se usa: spawn directo). */
  export default function Stockfish(
    flavor?: string,
    onMessage?: (line: string) => void
  ): {
    processCommand: (cmd: string) => void;
    terminate: () => void;
  };
}
