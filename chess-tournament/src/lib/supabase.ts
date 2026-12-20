// ---------------------------------------------------------------------------
// Cliente de Supabase para el navegador (sitio estático de GitHub Pages).
//
// - Solo usa la clave ANON (pública): todas las operaciones pasan por Row
//   Level Security en el servidor; nada depende de ocultar botones.
// - La sesión de administrador la gestiona Supabase Auth (localStorage +
//   refresh automático de token). No hay cookies propias ni servidor.
// - Si las variables públicas no están configuradas en el build (p. ej.
//   antes de que el propietario cree el proyecto), isSupabaseConfigured es
//   false y las páginas muestran un aviso en lugar de romperse: el sitio se
//   publica igualmente.
// ---------------------------------------------------------------------------

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

/** ¿El build tiene proyecto Supabase configurado? */
export const isSupabaseConfigured = SUPABASE_URL.startsWith("http") && SUPABASE_ANON_KEY.length > 20;

let client: SupabaseClient | null = null;

/** Cliente singleton (null si no está configurado). */
export function getSupabase(): SupabaseClient {
  if (!isSupabaseConfigured) {
    throw new Error("Supabase no está configurado en este build (NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY).");
  }
  client ??= createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
  return client;
}

/** Traduce un error de Postgres/Supabase a un mensaje legible en español. */
export function supabaseErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === "object" && err !== null && "message" in err) {
    return String((err as { message: unknown }).message);
  }
  return "Error inesperado.";
}
