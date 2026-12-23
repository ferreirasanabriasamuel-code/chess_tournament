"use client";

// ---------------------------------------------------------------------------
// Panel de análisis (admin): estado del análisis de una partida, progreso en
// vivo y acciones (re-analizar / cancelar). El motor corre en el WORKER de
// GitHub Actions (Stockfish WASM): el panel encola el trabajo (RPC
// enqueue_analysis), dispara el workflow (Edge Function trigger-analysis) y
// SONDEA AnalysisJob/Game para mostrar el progreso. Nunca en el navegador.
// ---------------------------------------------------------------------------

import { useCallback, useEffect, useRef, useState } from "react";
import { Notice } from "@/components/ui";
import { getSupabase } from "@/lib/supabase";
import { getAnalysisState } from "@/lib/db-extensions";
import { triggerAnalysisWorkflow } from "@/lib/analysis-trigger";

interface AnalysisState {
  game: {
    analysisStatus: string;
    analysisEngine: string | null;
    analysisDepth: number | null;
    analyzedAt: string | null;
    analysisError: string | null;
    accuracyWhite: number | null;
    accuracyBlack: number | null;
    plyCount: number;
  };
  job: {
    id: number;
    status: string;
    progress: number;
    total: number;
    attempts: number;
    cancelRequested: boolean;
    error: string | null;
  } | null;
  active: boolean;
}

const STATUS_LABEL: Record<string, string> = {
  none: "Sin analizar",
  pending: "En cola",
  in_progress: "Analizando…",
  analyzed: "Analizada",
  incomplete: "Análisis incompleto",
  failed: "Análisis fallido",
};

const STATUS_COLOR: Record<string, string> = {
  none: "var(--color-tx3)",
  pending: "#D9B44A",
  in_progress: "#5C7CFA",
  analyzed: "#8BC34A",
  incomplete: "#D9B44A",
  failed: "#E5484D",
};

export function AnalysisPanel({ gameId, onChanged }: { gameId: number; onChanged?: () => void }) {
  const [state, setState] = useState<AnalysisState | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async () => {
    try {
      const s = await getAnalysisState(gameId);
      if (!s) return null;
      const merged: AnalysisState = { ...s, job: s.job ? { ...s.job } : null };
      setState(merged);
      return merged;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error al consultar el análisis.");
      return null;
    }
  }, [gameId]);

  // Sondeo mientras haya un trabajo en marcha (o el estado lo pida)
  useEffect(() => {
    let stop = false;
    const tick = async () => {
      const s = await load();
      if (stop) return;
      const needsPolling = s?.active || s?.game.analysisStatus === "pending" || s?.game.analysisStatus === "in_progress";
      if (needsPolling) {
        timerRef.current = setTimeout(tick, 1500);
      } else if (s) {
        onChanged?.();
      }
    };
    void tick();
    return () => {
      stop = true;
      if (timerRef.current) clearTimeout(timerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameId]);

  async function start() {
    setBusy(true);
    setError(null);
    setNote(null);
    try {
      const { error: rpcError } = await getSupabase().rpc("enqueue_analysis", { game_id: gameId });
      if (rpcError) throw rpcError;
      const trigger = await triggerAnalysisWorkflow();
      if (!trigger.ok && trigger.note) setNote(trigger.note);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error al iniciar el análisis.");
    } finally {
      setBusy(false);
    }
  }

  // Despierta el worker sin volver a encolar el trabajo que ya está pendiente.
  async function wakeWorker() {
    setBusy(true);
    setError(null);
    setNote(null);
    try {
      const trigger = await triggerAnalysisWorkflow();
      if (!trigger.ok) {
        setNote(trigger.note ?? "No se pudo iniciar el worker. Volvé a intentarlo.");
      } else {
        setNote("Solicitud enviada a GitHub Actions. Comprobando el estado del worker…");
      }
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error al despertar el worker.");
    } finally {
      setBusy(false);
    }
  }

  async function cancel() {
    setBusy(true);
    try {
      if (state?.job) {
        await getSupabase()
          .from("AnalysisJob")
          .update({ cancelRequested: true, updatedAt: new Date().toISOString() })
          .eq("id", state.job.id);
      }
      await load();
    } finally {
      setBusy(false);
    }
  }

  const g = state?.game;
  const status = g?.analysisStatus ?? "none";
  const job = state?.job;
  const running = state?.active === true || status === "pending" || status === "in_progress";
  const done = job?.progress ?? 0;
  const total = job?.total ?? 0;
  const progress = job && total > 0 && (job.status === "pending" || job.status === "running") ? done / total : null;

  return (
    <section className="rounded-[10px] border border-line bg-bg2 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[15px] font-semibold text-tx1">Análisis con motor</h2>
        <span
          className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-[12px] font-semibold"
          style={{ color: STATUS_COLOR[status] ?? "var(--color-tx3)" }}
        >
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: STATUS_COLOR[status] ?? "var(--color-tx3)" }} />
          {STATUS_LABEL[status] ?? status}
        </span>
      </div>

      <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-2 rounded-lg border border-line bg-bg3/60 p-4 text-[13px] sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <dt className="text-[11px] font-semibold uppercase tracking-[0.06em] text-tx3">Motor</dt>
          <dd className="text-tx2">{g?.analysisEngine ?? "—"}</dd>
        </div>
        <div>
          <dt className="text-[11px] font-semibold uppercase tracking-[0.06em] text-tx3">Profundidad</dt>
          <dd className="font-mono text-tx2">{g?.analysisDepth ?? "—"}</dd>
        </div>
        <div>
          <dt className="text-[11px] font-semibold uppercase tracking-[0.06em] text-tx3">Precisión B/N</dt>
          <dd className="font-mono text-tx2">
            {g?.accuracyWhite != null || g?.accuracyBlack != null
              ? `${g?.accuracyWhite?.toFixed(1) ?? "—"}% / ${g?.accuracyBlack?.toFixed(1) ?? "—"}%`
              : "—"}
          </dd>
        </div>
        <div>
          <dt className="text-[11px] font-semibold uppercase tracking-[0.06em] text-tx3">Analizada</dt>
          <dd className="text-tx2">{g?.analyzedAt ? new Date(g.analyzedAt).toLocaleString("es") : "—"}</dd>
        </div>
      </dl>

      {running && progress != null ? (
        <div className="mt-3">
          <div className="h-2 overflow-hidden rounded-full bg-bginset">
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-300"
              style={{ width: `${Math.round(progress * 100)}%` }}
            />
          </div>
          <p className="mt-1.5 text-[12px] text-tx3" aria-live="polite">
            {job?.status === "pending" ? "En cola (esperando al worker de GitHub Actions)…" : `Analizando posición ${done} de ${total}…`}
            {job?.cancelRequested ? " · cancelando…" : ""}
          </p>
        </div>
      ) : null}

      {g?.analysisError && !running ? (
        <div className="mt-3">
          <Notice kind="warning">{g.analysisError}</Notice>
        </div>
      ) : null}
      {note ? (
        <div className="mt-3">
          <Notice kind="info">{note}</Notice>
        </div>
      ) : null}
      {error ? (
        <div className="mt-3">
          <Notice kind="error">{error}</Notice>
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {status === "pending" && job?.status === "pending" ? (
          <button
            type="button"
            className="inline-flex h-[34px] items-center rounded-lg border border-accent bg-bg3 px-3.5 text-[13px] font-semibold text-tx1 transition-colors hover:border-accent disabled:cursor-not-allowed disabled:opacity-40"
            onClick={wakeWorker}
            disabled={busy}
          >
            {busy ? "Iniciando worker…" : "Iniciar worker ahora"}
          </button>
        ) : (
          <button
            type="button"
            className="inline-flex h-[34px] items-center rounded-lg border border-linest bg-bg3 px-3.5 text-[13px] font-semibold text-tx1 transition-colors hover:border-accent disabled:cursor-not-allowed disabled:opacity-40"
            onClick={start}
            disabled={busy || running}
          >
            Re-analizar con Stockfish
          </button>
        )}
        {running ? (
          <button
            type="button"
            className="inline-flex h-[34px] items-center rounded-lg border border-linest bg-bg3 px-3.5 text-[13px] font-semibold text-tx2 transition-colors hover:border-[#E5484D] hover:text-[#E5484D]"
            onClick={cancel}
            disabled={busy}
          >
            Cancelar análisis
          </button>
        ) : null}
        <span className="text-[12px] text-tx3">
          El análisis corre en GitHub Actions (Stockfish WASM, profundidad fija {g?.analysisDepth ?? 10}); el
          sitio público muestra los resultados ya calculados.
        </span>
      </div>
    </section>
  );
}
