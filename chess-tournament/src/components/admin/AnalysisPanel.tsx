"use client";

// ---------------------------------------------------------------------------
// Panel de análisis (admin): estado del análisis de una partida, progreso en
// vivo y acciones (re-analizar / cancelar). El motor corre en el SERVIDOR
// durante la importación o al pulsar «Re-analizar»: nunca en el navegador
// ni en el sitio público de GitHub Pages.
// ---------------------------------------------------------------------------

import { useCallback, useEffect, useRef, useState } from "react";
import { Notice } from "@/components/ui";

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
    status: string;
    done: number;
    total: number;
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

export function AnalysisPanel({ gameId }: { gameId: number }) {
  const [state, setState] = useState<AnalysisState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/admin/games/${gameId}/analysis`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "No se pudo consultar el análisis.");
      setState(data);
      return data as AnalysisState;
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
    try {
      const res = await fetch(`/api/admin/games/${gameId}/analysis`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "start" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "No se pudo iniciar el análisis.");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error al iniciar el análisis.");
    } finally {
      setBusy(false);
    }
  }

  async function cancel() {
    setBusy(true);
    try {
      await fetch(`/api/admin/games/${gameId}/analysis`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "cancel" }),
      });
      await load();
    } finally {
      setBusy(false);
    }
  }

  const g = state?.game;
  const status = g?.analysisStatus ?? "none";
  const job = state?.job;
  const running = state?.active === true || status === "pending" || status === "in_progress";
  const progress =
    job && job.total > 0 && (job.status === "running" || job.status === "queued") ? job.done / job.total : null;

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
            {job?.status === "queued" ? "En cola…" : `Analizando posición ${job?.done ?? 0} de ${job?.total ?? 0}…`}
            {job?.cancelRequested ? " · cancelando…" : ""}
          </p>
        </div>
      ) : null}

      {g?.analysisError && !running ? (
        <div className="mt-3">
          <Notice kind="warning">{g.analysisError}</Notice>
        </div>
      ) : null}
      {error ? (
        <div className="mt-3">
          <Notice kind="error">{error}</Notice>
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="inline-flex h-[34px] items-center rounded-lg border border-linest bg-bg3 px-3.5 text-[13px] font-semibold text-tx1 transition-colors hover:border-accent disabled:cursor-not-allowed disabled:opacity-40"
          onClick={start}
          disabled={busy || running}
        >
          Re-analizar con Stockfish
        </button>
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
          El análisis corre en este servidor Node.js con profundidad fija; la versión exacta del motor
          queda registrada en la partida. El sitio público muestra los resultados ya calculados.
        </span>
      </div>
    </section>
  );
}
