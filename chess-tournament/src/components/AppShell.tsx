"use client";

// Estructura de la aplicación: barra lateral (escritorio) + barra superior con
// menú deslizante (móvil), según DESIGN.md §9 y §14.

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ChesserlyFab } from "./ChesserlyFab";

function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true" className="shrink-0">
      <rect x="0.5" y="0.5" width="19" height="19" rx="4" fill="#1b1b1a" />
      <rect x="2" y="2" width="8" height="8" rx="1" fill="#c9c6bd" />
      <rect x="10" y="2" width="8" height="8" rx="1" fill="#61615c" />
      <rect x="2" y="10" width="8" height="8" rx="1" fill="#61615c" />
      <rect x="10" y="10" width="8" height="8" rx="1" fill="#c9c6bd" />
    </svg>
  );
}

// Iconos de línea simples (stroke 1.6, 16px)
const iconProps = {
  width: 16,
  height: 16,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.7,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

const Icons = {
  home: () => (
    <svg {...iconProps} aria-hidden="true">
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5 9.5V21h5v-6h4v6h5V9.5" />
    </svg>
  ),
  games: () => (
    <svg width={16} height={16} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M10 2H3c-.55 0-1 .45-1 1v7c0 .55.45 1 1 1h7c.55 0 1-.45 1-1V3c0-.55-.45-1-1-1M9 9H4V4h5zm8.5 4c-2.48 0-4.5 2.02-4.5 4.5s2.02 4.5 4.5 4.5s4.5-2.02 4.5-4.5s-2.02-4.5-4.5-4.5m0 7a2.5 2.5 0 0 1 0-5a2.5 2.5 0 0 1 0 5m-7.96-6.96L6.5 16.09l-3.04-3.05l-1.42 1.42l3.05 3.04l-3.05 3.04l1.42 1.42l3.04-3.05l3.04 3.05l1.42-1.42l-3.05-3.04l3.05-3.04zM18.37 2.5c-.36-.62-1.38-.62-1.74 0l-4 7a1 1 0 0 0 .86 1.5h8c.36 0 .69-.19.86-.5c.18-.31.18-.69 0-1l-4-7ZM15.22 9l2.28-3.98L19.78 9h-4.55Z" />
    </svg>
  ),
  trophy: () => (
    <svg width={16} height={16} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M21 4h-3V3a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1v1H3a1 1 0 0 0-1 1v3a4 4 0 0 0 4 4h1.54A6 6 0 0 0 11 13.91V16h-1a3 3 0 0 0-3 3v2a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1v-2a3 3 0 0 0-3-3h-1v-2.09A6 6 0 0 0 16.46 12H18a4 4 0 0 0 4-4V5a1 1 0 0 0-1-1M6 10a2 2 0 0 1-2-2V6h2v2a6 6 0 0 0 .35 2Zm8 8a1 1 0 0 1 1 1v1H9v-1a1 1 0 0 1 1-1Zm2-10a4 4 0 0 1-8 0V4h8Zm4 0a2 2 0 0 1-2 2h-.35A6 6 0 0 0 18 8V6h2Z" />
    </svg>
  ),
  medal: () => (
    <svg {...iconProps} aria-hidden="true">
      <path d="M7.21 15L2.66 7.14a2 2 0 0 1 .13-2.2L4.4 2.8A2 2 0 0 1 6 2h12a2 2 0 0 1 1.6.8l1.6 2.14a2 2 0 0 1 .14 2.2L16.79 15M11 12L5.12 2.2M13 12l5.88-9.8M8 7h8" />
      <circle cx="12" cy="17" r="5" />
      <path d="M12 18v-2h-.5" />
    </svg>
  ),
  swords: () => (
    <svg width={16} height={16} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path fill="currentColor" d="m19.05 21.6l-2.925-2.9l-1.5 1.5q-.275.275-.7.275t-.7-.275q-.575-.575-.575-1.425t.575-1.425l4.225-4.225q.575-.575 1.425-.575t1.425.575q.275.275.275.7t-.275.7l-1.5 1.5l2.9 2.925q.3.3.3.7t-.3.7l-1.25 1.25q-.3.3-.7.3t-.7-.3M21.7 6.2L10.65 17.25l.125.1q.575.575.575 1.425t-.575 1.425q-.275.275-.7.275t-.7-.275l-1.5-1.5l-2.925 2.9q-.3.3-.7.3t-.7-.3L2.3 20.35q-.3-.3-.3-.7t.3-.7l2.9-2.925l-1.5-1.5q-.275-.275-.275-.7t.275-.7q.575-.575 1.425-.575t1.425.575l.1.125L17.425 2.475q.275-.275.638-.425t.762-.15H21q.425 0 .713.288T22 2.9v2.575q0 .2-.075.388T21.7 6.2M8.35 9.425l.6-.575l.575-.6l-.575.6zm-2.125.7l-3.65-3.65Q2.3 6.2 2.15 5.838T2 5.075V2.9q0-.425.288-.712T3 1.9h2.175q.4 0 .763.15t.637.425L10.25 6.15q.3.3.288.7t-.313.7q-.3.275-.7.288t-.7-.288L5.175 3.9H4v1.175l3.65 3.65q.275.275.275.688t-.275.712q-.3.3-.712.3t-.713-.3m3.025 5.7L20 5.075V3.9h-1.175L8.075 14.65zm0 0l-.6-.575l-.575-.6l.575.6z" />
    </svg>
  ),
  sparkle: () => (
    <span aria-hidden="true" className="inline-flex h-5 w-4 shrink-0 -translate-x-[1px] -translate-y-px items-center justify-center text-[17px] font-black leading-none tracking-[-0.12em]">!!</span>
  ),
  alert: () => (
    <svg width={16} height={16} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="m12 16l3.644 3.644a1.21 1.21 0 0 0 1.712 0l2.288-2.288a1.21 1.21 0 0 0 0-1.712L16 12l3.644-3.644a1.21 1.21 0 0 0 0-1.712l-2.288-2.288a1.21 1.21 0 0 0-1.712 0L12 8L8.356 4.356a1.21 1.21 0 0 0-1.712 0L4.356 6.644a1.21 1.21 0 0 0 0 1.712L8 12l-3.644 3.644a1.21 1.21 0 0 0 0 1.712l2.288 2.288a1.21 1.21 0 0 0 1.712 0z" />
    </svg>
  ),
  book: () => (
    <svg {...iconProps} aria-hidden="true">
      <path d="M12 6.2C9.8 4.5 6.5 4 3 4.8v14c3.5-.8 6.8-.3 9 1.4 2.2-1.7 5.5-2.2 9-1.4v-14c-3.5-.8-6.8-.3-9 1.4Z" />
      <path d="M12 6.2v14" />
    </svg>
  ),
  shield: () => (
    <svg {...iconProps} aria-hidden="true">
      <path d="M12 3l8 3v6c0 4.5-3.4 7.7-8 9-4.6-1.3-8-4.5-8-9V6l8-3Z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  ),
};

interface NavItem {
  href: string;
  label: string;
  icon: () => React.ReactNode;
  exact?: boolean;
}

const NAV_GROUPS: { title?: string; items: NavItem[] }[] = [
  {
    items: [{ href: "/", label: "Inicio", icon: Icons.home, exact: true }],
  },
  {
    title: "Torneos",
    items: [
      { href: "/categorias", label: "Categorías y divisiones", icon: Icons.trophy },
      { href: "/gran-torneo", label: "Campeonato por Equipos", icon: Icons.medal },
      { href: "/enfrentamientos", label: "Enfrentamientos", icon: Icons.swords },
    ],
  },
  {
    title: "Partidas y análisis",
    items: [
      { href: "/partidas", label: "Partidas", icon: Icons.games },
      { href: "/jugadas/brillantes", label: "Jugadas brillantes", icon: Icons.sparkle },
      { href: "/jugadas/errores", label: "Errores", icon: Icons.alert },
      { href: "/jugadas/aperturas", label: "Aperturas", icon: Icons.book },
    ],
  },
];

function isActive(pathname: string, item: NavItem) {
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(item.href + "/");
}

function NavLinks({ pathname, onNavigate, teamChampionship = false }: { pathname: string; onNavigate?: () => void; teamChampionship?: boolean }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-3 py-4">
      {NAV_GROUPS.map((group, gi) => (
        <div key={gi}>
          {group.title ? (
            <div className="mb-1.5 px-2.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-tx3">
              {group.title}
            </div>
          ) : null}
          <ul className="flex flex-col gap-0.5">
            {group.items.map((item) => {
              const active = isActive(pathname, item);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={`relative flex h-10 items-center gap-3 rounded-xl px-3 text-[13.5px] font-medium transition-[background-color,color,box-shadow,transform] duration-200 [&>svg]:shrink-0 [&>svg]:transition-colors [&>svg]:duration-150 ${
                      active
                        ? (teamChampionship ? "bg-gradient-to-r from-red-500/15 to-red-500/[0.045] text-tx1 shadow-[inset_0_1px_0_rgba(255,255,255,0.045),inset_0_0_0_1px_rgba(239,68,68,0.2),0_3px_9px_rgba(0,0,0,0.12)] [&>svg]:text-red-400" : "bg-gradient-to-r from-accent/15 to-accent/[0.045] text-tx1 shadow-[inset_0_1px_0_rgba(255,255,255,0.045),inset_0_0_0_1px_rgba(134,182,86,0.16),0_3px_9px_rgba(0,0,0,0.12)] [&>svg]:text-accenthi")
                        : "text-tx2 hover:translate-x-[1px] hover:bg-white/[0.045] hover:text-tx1 hover:[&>svg]:text-accenthi"
                    }`}
                  >
                    {active ? (
                      <span
                        aria-hidden="true"
                        className={`absolute left-0 top-1/2 h-[18px] w-[2px] -translate-y-1/2 rounded-full ${teamChampionship ? "bg-red-500" : "bg-accent"}`}
                      />
                    ) : null}
                    {item.icon()}
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}

function SidebarFooter() {
  return (
    <div className="border-t border-line px-3 py-3">
      <Link
        href="/admin"
        className="flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13.5px] font-medium text-tx3 transition-colors hover:bg-white/[0.05] hover:text-tx2"
      >
        <Icons.shield />
        Panel de administración
      </Link>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  // Cierra el menú móvil al cambiar de ruta (ajuste de estado durante render,
  // sin efectos en cascada)
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    if (menuOpen) setMenuOpen(false);
  }

  // Bloquea el scroll del fondo con el menú abierto
  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  const isAdmin = pathname.startsWith("/admin");
  const isTeamChampionship = pathname === "/gran-torneo" || pathname.startsWith("/gran-torneo/") || pathname === "/admin/gran-torneo" || pathname.startsWith("/admin/gran-torneo/");

  return (
    <div className={`flex min-h-screen ${isTeamChampionship ? "team-championship-shell" : ""}`}>
      {/* Barra lateral de escritorio */}
      <aside className="ct-glass-nav sticky top-0 hidden h-screen w-[270px] shrink-0 flex-col border-r border-line bg-bg1 lg:flex">
        <Link
          href="/"
          className="flex h-20 items-center justify-center border-b border-line px-3"
          aria-label="Sol de Dama — inicio"
        >
          <span className={`ct-brand-title whitespace-nowrap text-[36px] ${isTeamChampionship ? "text-red-400" : "text-accenthi"}`}>Sol de Dama</span>
        </Link>
        <NavLinks pathname={pathname} teamChampionship={isTeamChampionship} />
        <SidebarFooter />
      </aside>

      {/* Barra superior móvil */}
      <div className="ct-glass-nav fixed inset-x-0 top-0 z-40 flex h-16 items-center border-b border-line bg-bg1/95 px-3 backdrop-blur lg:hidden">
        <button
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          aria-label={menuOpen ? "Cerrar menú" : "Abrir menú"}
          aria-expanded={menuOpen}
          className="-ml-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-tx2 hover:bg-white/[0.06] hover:text-tx1"
        >
          {menuOpen ? (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          ) : (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          )}
        </button>
        {/* Nombre de la marca centrado en la barra superior móvil */}
        <Link
          href="/"
          className="absolute left-1/2 flex h-14 max-w-[calc(100vw-76px)] -translate-x-1/2 items-center justify-center"
          aria-label="Sol de Dama — inicio"
        >
          <span className={`ct-brand-title whitespace-nowrap text-[30px] ${isTeamChampionship ? "text-red-400" : "text-accenthi"}`}>Sol de Dama</span>
        </Link>
        <div className="ml-auto shrink-0">
          {isAdmin ? null : (
            <Link href="/admin" className="flex h-9 w-9 items-center justify-center rounded-lg text-tx3 hover:bg-white/[0.06] hover:text-tx2" aria-label="Panel de administración">
              <Icons.shield />
            </Link>
          )}
        </div>
      </div>

      {/* Menú deslizante móvil */}
      {menuOpen ? (
        <div className="fixed inset-x-0 bottom-0 top-16 z-30 lg:hidden" role="dialog" aria-modal="true" aria-label="Menú de navegación">
          <button
            type="button"
            aria-label="Cerrar menú"
            className="absolute inset-0 bg-black/50"
            onClick={() => setMenuOpen(false)}
          />
          <div className="ct-fade ct-glass-nav absolute inset-y-0 left-0 flex w-[268px] flex-col border-r border-line bg-bg1 pt-4 shadow-[0_8px_24px_rgba(0,0,0,0.4)]">
            <NavLinks pathname={pathname} teamChampionship={isTeamChampionship} onNavigate={() => setMenuOpen(false)} />
            <SidebarFooter />
          </div>
        </div>
      ) : null}

      {/* Contenido */}
      <main className="min-w-0 flex-1 pt-16 lg:pt-0">{children}</main>

      {/* Acceso flotante a Chesserly (oculto en el panel administrativo) */}
      {isAdmin ? null : <ChesserlyFab />}
    </div>
  );
}
