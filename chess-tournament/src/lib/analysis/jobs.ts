// ---------------------------------------------------------------------------
// Gestor de trabajos de análisis (cola en memoria del proceso del servidor)
//
// - Un solo análisis a la vez (no se lanzan cientos de procesos Stockfish);
//   el resto espera en cola FIFO.
// - Progreso consultable (GET /api/admin/games/[id]/analysis) mientras el
//   trabajo corre: posiciones analizadas / total.
// - Cancelación cooperativa: requestCancel marca el trabajo; el bucle lo
//   comprueba entre posiciones y termina de forma limpia.
// - El registro vive en globalThis para sobrevivir al hot-reload en desarrollo.
// ---------------------------------------------------------------------------

import { analyzeGameNow, type GameAnalysisSummary } from "./analyze-game";

export type AnalysisJobStatus = "queued" | "running" | "done" | "failed";

export interface AnalysisJob {
  gameId: number;
  status: AnalysisJobStatus;
  done: number;
  total: number;
  cancelRequested: boolean;
  startedAt: string;
  finishedAt?: string;
  error?: string;
  summary?: GameAnalysisSummary;
}

interface Registry {
  jobs: Map<number, AnalysisJob>;
  chain: Promise<void>;
}

const g = globalThis as unknown as { __analysisRegistry?: Registry };
const registry: Registry = (g.__analysisRegistry ??= { jobs: new Map(), chain: Promise.resolve() });

function runJob(gameId: number): void {
  const job = registry.jobs.get(gameId);
  if (!job) return;
  job.status = "running";
  registry.chain = registry.chain
    .then(() => analyzeGameNow(gameId, (done, total) => {
      const j = registry.jobs.get(gameId);
      if (j) {
        j.done = done;
        j.total = total;
      }
    }))
    .then((summary) => {
      const j = registry.jobs.get(gameId);
      if (j) {
        j.status = summary.status === "failed" ? "failed" : "done";
        j.finishedAt = new Date().toISOString();
        j.summary = summary;
        if (summary.error) j.error = summary.error;
      }
    })
    .catch((e: unknown) => {
      const j = registry.jobs.get(gameId);
      if (j) {
        j.status = "failed";
        j.finishedAt = new Date().toISOString();
        j.error = e instanceof Error ? e.message : String(e);
      }
    });
}

/** Encola (o reencola) el análisis de una partida. Idempotente: si el trabajo
 *  ya está en cola o en marcha, no se duplica. Devuelve el estado actual. */
export function enqueueAnalysis(gameId: number): AnalysisJob {
  const existing = registry.jobs.get(gameId);
  if (existing && (existing.status === "queued" || existing.status === "running")) {
    return existing;
  }
  const job: AnalysisJob = {
    gameId,
    status: "queued",
    done: 0,
    total: 0,
    cancelRequested: false,
    startedAt: new Date().toISOString(),
  };
  registry.jobs.set(gameId, job);
  runJob(gameId);
  return job;
}

/** Estado del trabajo (null si nunca se encoló en este proceso). */
export function getJob(gameId: number): AnalysisJob | undefined {
  return registry.jobs.get(gameId);
}

/** Solicita la cancelación cooperativa del análisis. */
export function requestCancel(gameId: number): boolean {
  const job = registry.jobs.get(gameId);
  if (!job || (job.status !== "queued" && job.status !== "running")) return false;
  job.cancelRequested = true;
  return true;
}

/** ¿Hay un análisis en marcha o en cola para esta partida? */
export function isJobActive(gameId: number): boolean {
  const job = registry.jobs.get(gameId);
  return job?.status === "queued" || job?.status === "running";
}
