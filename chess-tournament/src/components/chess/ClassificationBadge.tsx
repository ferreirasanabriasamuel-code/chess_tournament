// ---------------------------------------------------------------------------
// Insignia de clasificación de jugada (sistema B, estilo Chess.com).
//
// Círculo del color de la clasificación con una marca blanca
// en su interior (texto «!!»/«?!»/«?»/«!», icono ✓/✕/libro, o liso para
// «Buena»). Mantiene un tamaño fijo por variante para que la lista de
// jugadas quede alineada y no se sature. Componente puro (servidor y
// cliente) sin estado ni efectos.
// ---------------------------------------------------------------------------

import { CLASSIFICATIONS, type ClassificationKey } from "@/lib/pgn/classifications";

export type BadgeSize = "sm" | "md" | "lg";

const SIZES: Record<BadgeSize, { box: number; text: number; radius: number; stroke: number; iconBox: number }> = {
  sm: { box: 14, text: 9.5, radius: 4, stroke: 3, iconBox: 10 },
  md: { box: 18, text: 12, radius: 5, stroke: 2.6, iconBox: 13 },
  lg: { box: 22, text: 14.5, radius: 6, stroke: 2.4, iconBox: 16 },
};

// Iconos vectoriales propios (24×24, trazo blanco). Se dibujan a la
// escala del tamaño elegido.
const ICON_PATHS: Record<"check" | "cross" | "book" | "thumb-up" | "star", string> = {
  check: "M5.5 12.8l4.3 4.3 8.7-10.2",
  cross: "M6.4 6.4l11.2 11.2M17.6 6.4L6.4 17.6",
  book: "M12 6.4C10.2 5.1 7.8 4.6 4.9 4.9v13.6c2.9-.3 5.3.2 7.1 1.5 1.8-1.3 4.2-1.8 7.1-1.5V4.9c-2.9-.3-5.3.2-7.1 1.5ZM12 6.4v13.5",
  "thumb-up": "M7 10v10H4V10h3Zm2 0 4-7c1.4 0 2.2 1.2 1.8 2.5L14 9h5a2 2 0 0 1 2 2l-1.5 7a2 2 0 0 1-2 2H9V10Z",
  star: "m12 2.8 2.8 5.7 6.3.9-4.6 4.5 1.1 6.3-5.6-3-5.6 3 1.1-6.3-4.6-4.5 6.3-.9L12 2.8Z",
};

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

  let inner: React.ReactNode = null;
  if (meta.mark.kind === "text") {
    inner = (
      <span
        aria-hidden="true"
        className="select-none font-mono leading-none text-white"
        style={{ fontSize: s.text, fontWeight: 800, letterSpacing: meta.mark.text.length > 1 ? "-0.06em" : 0 }}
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
        <path d={ICON_PATHS[meta.mark.icon]} />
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
        backgroundColor: meta.color,
        boxShadow: "inset 0 -1px 0 rgba(0,0,0,0.18)",
      }}
    >
      {inner}
    </span>
  );
}
