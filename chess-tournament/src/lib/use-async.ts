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
  const [state, setState] = useState<AsyncDataState<T>>({ phase: "loading" });

  useEffect(() => {
    let cancelled = false;
    if (!isSupabaseConfigured) {
      setState({ phase: "no-config" });
      return;
    }
    setState({ phase: "loading" });
    loader()
      .then((data) => {
        if (!cancelled) setState({ phase: "ready", data });
      })
      .catch((e) => {
        if (!cancelled) {
          setState({ phase: "error", message: supabaseErrorMessage(e) });
        }
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return state;
}
