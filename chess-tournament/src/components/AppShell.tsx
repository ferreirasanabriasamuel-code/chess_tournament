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
      <rect x="0.5" y="0.5" width="19" height="19" rx="4" fill="#1b1b1a" stroke="rgba(255,255,255,0.14)" />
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
    <svg {...iconProps} aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M3 9h18M3 15h18M9 3v18M15 3v18" strokeWidth="1.2" />
    </svg>
  ),
  trophy: () => (
    <svg {...iconProps} aria-hidden="true">
      <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z" />
      <path d="M7 6H4a2 2 0 0 0 2 4h1M17 6h3a2 2 0 0 1-2 4h-1" />
    </svg>
  ),
  swords: () => (
    <svg {...iconProps} aria-hidden="true">
      <path d="M4 4l7 7M4 4v3M4 4h3M20 4l-7 7M20 4v3M20 4h-3" />
      <path d="M11 11l-4 4 2 2 4-4M13 11l4 4-2 2-4-4" />
      <path d="M6 18l-2 2M18 18l2 2" />
    </svg>
  ),
  sparkle: () => (
    <svg {...iconProps} aria-hidden="true">
      <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" />
      <path d="M18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z" strokeWidth="1.3" />
    </svg>
  ),
  alert: () => (
    <svg {...iconProps} aria-hidden="true">
      <path d="M12 4 2.5 20h19L12 4Z" />
      <path d="M12 10v4M12 17.5v.5" />
    </svg>
  ),
  // Caballo de ajedrez minimalista (línea, estilo Lucide ISC). Se usa en el
  // acceso a «Aperturas» y, a mayor tamaño, en el botón flotante de Chesserly.
  knight: () => (
    <svg {...iconProps} aria-hidden="true">
      <path d="M5 20a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v1a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1z" />
      <path d="M16.5 18c1-2 2.5-5 2.5-9a7 7 0 0 0-7-7H6.635a1 1 0 0 0-.768 1.64L7 5l-2.32 5.802a2 2 0 0 0 .95 2.526l2.87 1.456" />
      <path d="m15 5 1.425-1.425" />
      <path d="m17 8 1.53-1.53" />
      <path d="M9.713 12.185 7 18" />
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
      { href: "/gran-torneo", label: "Gran Torneo", icon: Icons.trophy },
      { href: "/enfrentamientos", label: "Enfrentamientos", icon: Icons.swords },
    ],
  },
  {
    title: "Partidas y análisis",
    items: [
      { href: "/partidas", label: "Partidas", icon: Icons.games },
      { href: "/jugadas/brillantes", label: "Jugadas brillantes", icon: Icons.sparkle },
      { href: "/jugadas/errores", label: "Errores", icon: Icons.alert },
      { href: "/jugadas/aperturas", label: "Aperturas", icon: Icons.knight },
    ],
  },
];

function isActive(pathname: string, item: NavItem) {
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(item.href + "/");
}

function NavLinks({ pathname, onNavigate }: { pathname: string; onNavigate?: () => void }) {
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
                        ? "bg-gradient-to-r from-accent/15 to-accent/[0.045] text-tx1 shadow-[inset_0_1px_0_rgba(255,255,255,0.045),inset_0_0_0_1px_rgba(134,182,86,0.16),0_3px_9px_rgba(0,0,0,0.12)] [&>svg]:text-accenthi"
                        : "text-tx2 hover:translate-x-[1px] hover:bg-white/[0.045] hover:text-tx1 hover:[&>svg]:text-accenthi"
                    }`}
                  >
                    {active ? (
                      <span
                        aria-hidden="true"
                        className="absolute left-0 top-1/2 h-[18px] w-[2px] -translate-y-1/2 rounded-full bg-accent"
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

  return (
    <div className="flex min-h-screen">
      {/* Barra lateral de escritorio */}
      <aside className="ct-glass-nav sticky top-0 hidden h-screen w-[232px] shrink-0 flex-col border-r border-line bg-bg1 lg:flex">
        <Link
          href="/"
          className="flex h-14 items-center justify-center gap-2.5 border-b border-line px-3"
          aria-label="Chess Tournament — inicio"
        >
          <LogoMark />
          <span className="whitespace-nowrap text-[14.5px] font-semibold text-tx1">Chess Tournament</span>
        </Link>
        <NavLinks pathname={pathname} />
        <SidebarFooter />
      </aside>

      {/* Barra superior móvil */}
      <div className="ct-glass-nav fixed inset-x-0 top-0 z-40 flex h-14 items-center border-b border-line bg-bg1/95 px-4 backdrop-blur lg:hidden">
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
        {/* El título queda centrado con independencia del ancho de los elementos laterales */}
        <Link
          href="/"
          className="absolute left-1/2 flex -translate-x-1/2 items-center gap-2"
          aria-label="Chess Tournament — inicio"
        >
          <LogoMark size={26} />
          <span className="whitespace-nowrap text-[14px] font-semibold text-tx1">Chess Tournament</span>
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
        <div className="fixed inset-0 z-30 lg:hidden" role="dialog" aria-modal="true" aria-label="Menú de navegación">
          <button
            type="button"
            aria-label="Cerrar menú"
            className="absolute inset-0 bg-black/50"
            onClick={() => setMenuOpen(false)}
          />
          <div className="ct-fade ct-glass-nav absolute inset-y-0 left-0 flex w-[268px] flex-col border-r border-line bg-bg1 pt-14 shadow-[0_8px_24px_rgba(0,0,0,0.4)]">
            <NavLinks pathname={pathname} onNavigate={() => setMenuOpen(false)} />
            <SidebarFooter />
          </div>
        </div>
      ) : null}

      {/* Contenido */}
      <main className="min-w-0 flex-1 pt-14 lg:pt-0">{children}</main>

      {/* Acceso flotante a Chesserly (oculto en el panel administrativo) */}
      {isAdmin ? null : <ChesserlyFab />}
    </div>
  );
}
