// ---------------------------------------------------------------------------
// Hook de carga de datos para las páginas cliente del sitio estático.
//
// Las páginas se prerenderizan vacías (con su marcador de carga) y piden los
// datos a Supabase desde el navegador. Este hook normaliza los cuatro estados
// posibles: loading / no-config (build sin proyecto) / error / ready.
// ---------------------------------------------------------------------------

"use client";

import { useEffect, useState } from "react";
import { isSupabaseConfigured, supabaseErrorMessage } from "./supabase";

export type AsyncDataState<T> =
  | { phase: "loading" }
  | { phase: "no-config" }
  | { phase: "error"; message: string }
  | { phase: "ready"; data: T };

export function useAsyncData<T>(
  loader: () => Promise<T>,
  deps: unknown[] = []
): AsyncDataState<T> {
  // El estado inicial (incluido «no-config») se calcula SIN efecto: los builds
  // sin proyecto Supabase muestran el aviso desde el primer render.
  const [state, setState] = useState<AsyncDataState<T>>(() =>
    isSupabaseConfigured ? { phase: "loading" } : { phase: "no-config" }
  );

  useEffect(() => {
    let cancelled = false;
    if (!isSupabaseConfigured) return;

    // La carga (y el reinicio a «loading» cuando cambian las deps) se lanza en
    // una microtarea: nunca se llama setState sincrónicamente dentro del efecto.
    void Promise.resolve().then(() => {
      if (cancelled) return;
      setState((prev) => (prev.phase === "loading" ? prev : { phase: "loading" }));
      loader()
        .then((data) => {
          if (!cancelled) setState({ phase: "ready", data });
        })
        .catch((e) => {
          if (!cancelled) {
            setState({ phase: "error", message: supabaseErrorMessage(e) });
          }
        });
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return state;
}
