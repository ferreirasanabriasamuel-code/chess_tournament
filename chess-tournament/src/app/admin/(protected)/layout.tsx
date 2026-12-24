"use client";

// ---------------------------------------------------------------------------
// Layout protegido del panel. La sesión la gestiona Supabase Auth en el
// navegador; el ROL se comprueba contra AdminProfile en el servidor (RLS).
// ---------------------------------------------------------------------------

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { AdminNav, LogoutButton } from "@/components/AdminNav";
import { buttonClass } from "@/components/ui";
import { useAdminSession } from "@/lib/admin-auth";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = useAdminSession();
  const router = useRouter();

  useEffect(() => {
    if (session.state === "unauthenticated") {
      router.replace("/admin/login");
    }
  }, [session.state, router]);

  if (session.state === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg0">
        <div className="flex flex-col items-center gap-3">
          <svg className="h-6 w-6 animate-spin text-tx3" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2.5" />
            <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
          <p className="text-[13px] text-tx2">Comprobando sesión…</p>
        </div>
      </div>
    );
  }

  if (session.state === "no-config") {
    return (
      <div className="ct-admin min-h-screen bg-bg0">
        <div className="mx-auto max-w-[560px] px-4 pt-16">
          <div className="rounded-[10px] border border-amber/40 bg-amber/10 px-4 py-3.5 text-[13px] leading-5 text-amber">
            <p className="font-semibold">Supabase no está configurado en este build.</p>
            <p className="mt-1">
              Define NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY (ver docs/SUPABASE.md).
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (session.state === "unauthenticated") {
    return null;
  }

  if (session.state === "forbidden") {
    return (
      <div className="min-h-screen bg-bg0">
        <div className="mx-auto max-w-[560px] px-4 pt-16">
          <div className="rounded-[10px] border border-danger/40 bg-danger/10 px-4 py-3.5 text-[13px] leading-5 text-danger">
            <p className="font-semibold">La sesión no tiene rol de administrador.</p>
            <p className="mt-1">
              Falta su registro en AdminProfile (ver docs/SUPABASE.md).
            </p>
          </div>
          <div className="mt-4">
            <button type="button" className={buttonClass("secondary")} onClick={() => void session.signOut()}>
              Cerrar sesión
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-bg0">
      <div className="ct-admin-topbar ct-glass-nav border-b border-line bg-bg1">
        <div className="mx-auto flex h-12 max-w-[1100px] items-center justify-between gap-4 px-4 lg:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span className="shrink-0 rounded-md border border-amber/40 bg-amber/10 px-1.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-wide text-amber">
              Admin
            </span>
            <AdminNav />
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <span className="hidden truncate text-[12px] text-tx3 sm:block" title={session.profile.email}>
              {session.profile.displayName ?? session.profile.email}
            </span>
            <LogoutButton />
          </div>
        </div>
      </div>
      {children}
    </div>
  );
}
