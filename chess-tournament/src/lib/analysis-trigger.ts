// ---------------------------------------------------------------------------
// Disparo del worker de análisis (GitHub Actions) desde el navegador.
//
// El motor de Stockfish NUNCA corre en el navegador: las partidas se analizan
// en el workflow «Análisis Stockfish» de GitHub Actions. Este helper pide a la
// Edge Function `trigger-analysis` (Supabase) que lance el workflow:
//
//   1. supabase-js manda automáticamente el JWT de la sesión (Authorization).
//   2. La Edge Function comprueba el rol admin y dispara el workflow con su
//      PAT (ese token NUNCA pasa por el navegador).
//
// Si la Edge Function no está desplegada o GitHub falla, no es un error fatal:
// el workflow tiene un barrido programado (cron cada 30 minutos) que recoge
// la cola igualmente. El resultado se refleja en el sondeo del AnalysisPanel.
// ---------------------------------------------------------------------------

"use client";

import { getSupabase } from "./supabase";

export interface TriggerResult {
  ok: boolean;
  /** Mensaje legible cuando el disparo inmediato no fue posible. */
  note?: string;
}

export async function triggerAnalysisWorkflow(): Promise<TriggerResult> {
  try {
    const { error } = await getSupabase().functions.invoke("trigger-analysis", { method: "POST" });
    if (error) {
      return {
        ok: false,
        note:
          "No se pudo disparar el worker ahora mismo (¿Edge Function sin desplegar?): " +
          "el barrido periódico lo recogerá en menos de 30 minutos.",
      };
    }
    return { ok: true };
  } catch {
    return {
      ok: false,
      note:
        "No se pudo disparar el worker ahora mismo: el barrido periódico lo recogerá en menos de 30 minutos.",
    };
  }
}
