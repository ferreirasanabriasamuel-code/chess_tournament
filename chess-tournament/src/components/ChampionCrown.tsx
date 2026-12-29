import { useId } from "react";

type CrownTier = "gold" | "diamond" | "silver" | "bronze" | "ruby";

const finish: Record<CrownTier, { light: string; mid: string; dark: string; stroke: string }> = {
  gold: { light: "#FFF0A6", mid: "#E5B638", dark: "#9B6811", stroke: "#8A5A0A" },
  diamond: { light: "#FFFFFF", mid: "#8DEBFF", dark: "#168CB8", stroke: "#5CCCEB" },
  silver: { light: "#FFFFFF", mid: "#BFC8D2", dark: "#697786", stroke: "#64717D" },
  bronze: { light: "#F2C49D", mid: "#B9784D", dark: "#754326", stroke: "#704124" },
  ruby: { light: "#FFC0CB", mid: "#C6284F", dark: "#650D28", stroke: "#8D1738" },
};

export function ChampionCrown({ tier, size = 19 }: { tier: CrownTier; size?: number }) {
  const colors = finish[tier];
  const reactId = useId();
  const gradientId = `champion-crown-${tier}-${reactId.replace(/:/g, "")}`;
  const label = tier === "gold" ? "Corona dorada · Campeón de categoría" : tier === "diamond" ? "Corona diamante · Campeón entre divisiones" : tier === "silver" ? "Corona plateada" : tier === "ruby" ? "Corona Rubí Premium · Campeón absoluto por equipos" : "Corona de bronce";
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-label={label} role="img" className="inline-block shrink-0 align-[-2px]">
      <defs>
        <linearGradient id={gradientId} x1="4" y1="3" x2="20" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={colors.light} />
          <stop offset=".28" stopColor={colors.mid} />
          <stop offset=".43" stopColor="#FFFFFF" />
          <stop offset=".58" stopColor={colors.mid} />
          <stop offset="1" stopColor={colors.dark} />
        </linearGradient>
      </defs>
      <path d="M3 7.5 7.1 11l4.9-7 4.9 7L21 7.5 19.2 19H4.8L3 7.5Z" fill={`url(#${gradientId})`} stroke={colors.stroke} strokeWidth="1.15" strokeLinejoin="round" />
    </svg>
  );
}
