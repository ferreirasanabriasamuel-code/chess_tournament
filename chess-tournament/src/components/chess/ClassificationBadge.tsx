// ---------------------------------------------------------------------------
// Insignia de clasificación de jugada — estilo visual Chesserly.
//
// Círculo "gelatina brillante": gradiente radial (foco de luz arriba-izquierda),
// reborde interior claro, sombra inferior interna y sombra proyectada. La marca
// interior es blanca (texto «!!»/«?!»/«?»/«??» o icono ✓/✕/libro/pulgar/estrella).
// «Brillante» es la excepción: superficie plana con halo de color, como en el
// original. Sin emoji: todas las marcas son texto o iconos vectoriales propios.
//
// El sistema de clasificaciones (categorías, umbrales y criterios) vive en
// src/lib/pgn/classifications.ts y NO se altera aquí: este componente es
// presentación pura (funciona en servidor y cliente, sin estado ni efectos).
// ---------------------------------------------------------------------------

import { CLASSIFICATIONS, type ClassificationKey } from "@/lib/pgn/classifications";

export type BadgeSize = "sm" | "md" | "lg";

const SIZES: Record<BadgeSize, { box: number; text: number; radius: number; stroke: number; iconBox: number }> = {
  sm: { box: 14, text: 9.5, radius: 4, stroke: 2.6, iconBox: 10 },
  md: { box: 18, text: 12, radius: 5, stroke: 2.3, iconBox: 13 },
  lg: { box: 22, text: 14.5, radius: 6, stroke: 2.1, iconBox: 16 },
};

// Iconos vectoriales propios (24×24, trazo blanco). Se dibujan a la
// escala del tamaño elegido. Se exportan para que el tablero pueda
// dibujar la misma marca dentro de su insignia en SVG (tamaño fluido).
/** Escala óptica por símbolo para que todos tengan el mismo peso visual. */
export const BADGE_ICON_SCALE: Record<"check" | "cross" | "book" | "thumb-up" | "star", number> = {
  check: 0.96,
  cross: 0.94,
  book: 0.78,
  "thumb-up": 0.70,
  star: 0.72,
};

export const BADGE_ICON_PATHS: Record<"check" | "cross" | "book" | "thumb-up" | "star", string> = {
  check: "M5.5 12.8l4.3 4.3 8.7-10.2",
  cross: "M6.4 6.4l11.2 11.2M17.6 6.4L6.4 17.6",
  book: "M12 6.4C10.2 5.1 7.8 4.6 4.9 4.9v13.6c2.9-.3 5.3.2 7.1 1.5 1.8-1.3 4.2-1.8 7.1-1.5V4.9c-2.9-.3-5.3.2-7.1 1.5ZM12 6.4v13.5",
  "thumb-up": "M7 10v10H4V10h3Zm2 0 4-7c1.4 0 2.2 1.2 1.8 2.5L14 9h5a2 2 0 0 1 2 2l-1.5 7a2 2 0 0 1-2 2H9V10Z",
  star: "m12 2.8 2.8 5.7 6.3.9-4.6 4.5 1.1 6.3-5.6-3-5.6 3 1.1-6.3-4.6-4.5 6.3-.9L12 2.8Z",
};

/** #RRGGBB → [r, g, b]. */
export function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

/** Mezcla el color con blanco (t > 0) o negro (t < 0). */
export function mixColor(hex: string, t: number): string {
  const [r, g, b] = hexToRgb(hex);
  const target = t >= 0 ? 255 : 0;
  const k = Math.abs(t);
  const c = (v: number) => Math.round(v + (target - v) * k);
  return `rgb(${c(r)},${c(g)},${c(b)})`;
}

export function ClassificationBadge({
  classification,
  size = "sm",
  withTitle = true,
  className = "",
}: {
  classification: ClassificationKey;
  size?: BadgeSize;
  withTitle?: boolean;
  className?: string;
}) {
  const meta = CLASSIFICATIONS[classification];
  if (!meta) return null;
  const s = SIZES[size];

  // Todas las insignias comparten acabado glossy, incluido Brillante:
  // reflejo interior recortado por el círculo, sin halo exterior.
  const surface = {
    position: "relative" as const,
    overflow: "hidden" as const,
    background: `radial-gradient(circle at 32% 26%, ${mixColor(meta.color, 0.45)} 0%, ${meta.color} 48%, ${mixColor(meta.color, -0.38)} 100%)`,
    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.38), inset 0 -2px 3px rgba(0,0,0,0.24)",
  };

  let inner: React.ReactNode = null;
  if (meta.mark.kind === "text") {
    inner = (
      <span
        aria-hidden="true"
        className="select-none leading-none text-white"
        style={{ fontSize: s.text, fontWeight: 900, fontFamily: "ui-rounded, system-ui, sans-serif", letterSpacing: meta.mark.text.length > 1 ? "-0.12em" : 0 }}
      >
        {meta.mark.text}
      </span>
    );
  } else if (meta.mark.kind === "icon") {
    inner = (
      <svg
        aria-hidden="true"
        width={s.iconBox}
        height={s.iconBox}
        viewBox="0 0 24 24"
        fill="none"
        stroke="white"
        strokeWidth={s.stroke}
        strokeLinecap="round"
        strokeLinejoin="round"
        
      >
        <g transform={`translate(12 12) scale(${BADGE_ICON_SCALE[meta.mark.icon]}) translate(-12 -12)`}><path d={BADGE_ICON_PATHS[meta.mark.icon]} /></g>
      </svg>
    );
  }

  return (
    <span
      role="img"
      aria-label={`${meta.label}: ${meta.description}`}
      title={withTitle ? `${meta.label} — ${meta.description}` : undefined}
      className={`inline-flex shrink-0 items-center justify-center ${className}`}
      style={{
        width: s.box,
        height: s.box,
        borderRadius: 9999,
        ...surface,
      }}
    >
      <span aria-hidden="true" style={{ position: "absolute", left: "12%", top: "2%", width: "76%", height: "43%", borderRadius: "9999px", background: "rgba(255,255,255,0.22)", pointerEvents: "none" }} />
      <span style={{ position: "relative", zIndex: 1, display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
        {inner}
      </span>
    </span>
  );
}
