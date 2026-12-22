// ---------------------------------------------------------------------------
// Sesión administrativa en el navegador (Supabase Auth + rol en AdminProfile).
//
// - La sesión la gestionan las cookies de supabase-js (localStorage + refresh
//   automático): persiste entre visitas y entre despliegues.
// - El ROL se comprueba contra la tabla AdminProfile en el servidor (RLS):
//   no basta con tener sesión; hay que figurar como administrador.
// - Las páginas usan useAdminSession(): { state: "loading" | "unauthenticated"
//   | "forbidden" | "ok", session, profile, signOut() }.
// ---------------------------------------------------------------------------

"use client";

import { useCallback, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { getSupabase, isSupabaseConfigured } from "./supabase";

export interface AdminProfile {
  id: string;
  email: string;
  role: string;
  displayName: string | null;
}

export type AdminSessionState =
  | { state: "loading" }
  | { state: "unauthenticated" }
  | { state: "forbidden"; session: Session }
  | { state: "no-config" }
  | { state: "ok"; session: Session; profile: AdminProfile };

export function useAdminSession(): AdminSessionState & { signOut: () => Promise<void> } {
  // El estado inicial (incluido «no-config») se calcula SIN efecto.
  const [value, setValue] = useState<AdminSessionState>(() =>
    isSupabaseConfigured ? { state: "loading" } : { state: "no-config" }
  );

  const load = useCallback(async () => {
    if (!isSupabaseConfigured) {
      return;
    }
    const sb = getSupabase();
    const { data: { session } } = await sb.auth.getSession();
    if (!session) {
      setValue({ state: "unauthenticated" });
      return;
    }
    const { data: profile, error } = await sb
      .from("AdminProfile")
      .select("id,email,role,displayName")
      .eq("id", session.user.id)
      .maybeSingle();
    if (error || !profile || (profile as AdminProfile).role !== "admin") {
      setValue({ state: "forbidden", session });
      return;
    }
    setValue({ state: "ok", session, profile: profile as AdminProfile });
  }, []);

  useEffect(() => {
    // La comprobación inicial se lanza en una microtarea (toda la escritura de
    // estado ocurre tras awaits: nunca sincrónicamente dentro del efecto).
    void Promise.resolve().then(() => load());
    if (!isSupabaseConfigured) return;
    const sb = getSupabase();
    const { data: sub } = sb.auth.onAuthStateChange(() => {
      void load();
    });
    return () => sub.subscription.unsubscribe();
  }, [load]);

  const signOut = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    await getSupabase().auth.signOut();
  }, []);

  return { ...value, signOut };
}
