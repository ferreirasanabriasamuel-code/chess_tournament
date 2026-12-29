"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

const TABS = [
  { href: "/admin", label: "Resumen", exact: true },
  { href: "/admin/torneos", label: "Torneos" },
  { href: "/admin/gran-torneo", label: "Campeonato por Equipos" },
  { href: "/admin/enfrentamientos", label: "Enfrentamientos" },
  { href: "/admin/clasificacion", label: "Clasificación" },
  { href: "/admin/partidas", label: "Partidas" },
  { href: "/admin/partidas/importar", label: "Importar PGN" },
  { href: "/admin/categorias", label: "Categorías" },
];

export function AdminNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Secciones del panel" className="min-w-0 overflow-x-auto">
      <ul className="flex items-center gap-0.5">
        {TABS.map((tab) => {
          const active = tab.exact ? pathname === tab.href : pathname === tab.href || pathname.startsWith(tab.href + "/");
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={`flex h-8 items-center whitespace-nowrap rounded-lg px-2.5 text-[12.5px] font-medium transition-colors ${
                  active ? "bg-accentdim text-accenthi shadow-[inset_0_0_0_1px_rgba(134,182,86,0.18)]" : "text-tx2 hover:bg-white/[0.05] hover:text-tx1"
                }`}
              >
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function LogoutButton() {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={async () => {
        const { getSupabase, isSupabaseConfigured } = await import("@/lib/supabase");
        if (isSupabaseConfigured) {
          await getSupabase().auth.signOut();
        }
        router.push("/admin/login");
        router.refresh();
      }}
      className="shrink-0 rounded-lg border border-line bg-bg2 px-3 py-1.5 text-[12px] font-semibold text-tx2 shadow-sm transition-colors hover:border-danger/40 hover:bg-danger/10 hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
    >
      Cerrar sesión
    </button>
  );
}
