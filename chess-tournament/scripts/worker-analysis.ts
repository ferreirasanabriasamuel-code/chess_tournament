// ---------------------------------------------------------------------------
// Worker de análisis con Stockfish (GitHub Actions).
//
// Ejecución:  npx tsx scripts/worker-analysis.ts    (requiere DATABASE_URL)
//
// Flujo (cola persistente en la tabla AnalysisJob):
//  1. Recuperación de interrupciones: requeue_stale_analysis_jobs() devuelve
//     a 'pending' los trabajos 'running' sin actividad > 15 min (worker
//     muerto) y marca 'failed' los que agotaron reintentos.
//  2. Bucle de reclamación atómica: claim_analysis_job() (SELECT … FOR
//     UPDATE SKIP LOCKED) toma el trabajo pendiente más antiguo. Dos workers
//     simultáneos nunca toman el mismo trabajo.
//  3. Análisis: analyzeGameNow (Stockfish WASM, profundidad fija 10) con
//     progreso y cancelación:
//      - onProgress  → AnalysisJob.progress + updatedAt (latido que evita
//        que el recuperador lo devuelva a la cola mientras trabaja).
//      - isCanceled  → consulta cancelRequested al menos una vez por segundo.
//  4. Cierre: 'done' con resumen (o 'failed' si el motor no produjo ninguna
//     evaluación). El reintento parte de cero: claim_analysis_job reinicia
//     el progreso y suma un intento (máximo 5 por política de requeue).
//
// Salida con código 0 aunque haya partidas fallidas (son estados válidos de
// negocio); solo errores de infraestructura (sin DATABASE_URL, sin motor)
// salen con código ≠ 0 para que Actions los señalice.
// ---------------------------------------------------------------------------

import { prisma } from "../src/lib/prisma";
import { analyzeGameNow, type GameAnalysisSummary } from "../src/lib/analysis/analyze-game";

interface ClaimedJob {
  id: number;
  gameId: number;
  status: string;
  attempts: number;
  progress: number;
  total: number;
  cancelRequested: boolean;
  error: string | null;
}

function summaryText(s: GameAnalysisSummary): string {
  const parts = [
    s.status,
    `${s.evaluated}/${s.positions} posiciones`,
    `${s.classifiedMoves} jugadas clasificadas`,
    `${s.engineName} · profundidad ${s.depth}`,
  ];
  if (s.accuracyWhite != null || s.accuracyBlack != null) {
    parts.push(`precisión ${s.accuracyWhite?.toFixed(1) ?? "—"}%/${s.accuracyBlack?.toFixed(1) ?? "—"}%`);
  }
  if (s.error) parts.push(s.error);
  return parts.join(" · ");
}

async function main(): Promise<void> {
  if (!process.env.DATABASE_URL) {
    console.error("Falta DATABASE_URL (cadena PostgreSQL de Supabase).");
    process.exit(1);
  }

  // 1) Recuperación de interrupciones (workers muertos en ejecuciones previas)
  const requeued = await prisma.$queryRaw<{ requeue_stale_analysis_jobs: number }[]>`
    select public.requeue_stale_analysis_jobs() as requeue_stale_analysis_jobs
  `;
  const nRequeued = Number(requeued[0]?.requeue_stale_analysis_jobs ?? 0);
  if (nRequeued > 0) {
    console.log(`↻ Recuperación: ${nRequeued} trabajo(s) interrumpido(s) devuelto(s) a la cola.`);
  }

  let processed = 0;
  let failed = 0;

  // 2) Bucle de trabajos hasta vaciar la cola
  for (;;) {
    const claimed = await prisma.$queryRaw<{ claim_analysis_job: ClaimedJob | null }[]>`
      select public.claim_analysis_job() as claim_analysis_job
    `;
    const job = claimed[0]?.claim_analysis_job ?? null;
    if (!job) break;

    console.log(
      `\n▶ Trabajo #${job.id}: partida ${job.gameId} (${job.total} posiciones, intento ${job.attempts})`
    );

    // 3) Análisis con progreso + cancelación cooperativa
    let lastCancelCheck = 0;
    let cancelRequested = false;
    let lastProgressWrite = 0;
    try {
      const summary = await analyzeGameNow(
        job.gameId,
        async (done, total) => {
          const now = Date.now();
          // Latido: como muy atrás cada 2 s (las posiciones tardan < 1 s,
          // así que updatedAt nunca envejece 15 min mientras el worker vive)
          if (now - lastProgressWrite > 2000 || done === total) {
            lastProgressWrite = now;
            await prisma.analysisJob.update({
              where: { id: job.id },
              data: { progress: done, total, updatedAt: new Date() },
            });
          }
        },
        async () => {
          const now = Date.now();
          if (now - lastCancelCheck < 1000) return cancelRequested;
          lastCancelCheck = now;
          const fresh = await prisma.analysisJob.findUnique({
            where: { id: job.id },
            select: { cancelRequested: true },
          });
          cancelRequested = fresh?.cancelRequested ?? false;
          return cancelRequested;
        }
      );

      // 4) Cierre del trabajo
      const ok = summary.status !== "failed";
      await prisma.analysisJob.update({
        where: { id: job.id },
        data: {
          status: ok ? "done" : "failed",
          progress: summary.evaluated,
          total: summary.positions,
          error: summary.error ?? null,
          summary: summaryText(summary),
          finishedAt: new Date(),
          updatedAt: new Date(),
        },
      });
      console.log(
        ok
          ? `✓ Partida ${job.gameId}: ${summary.status} · ${summary.evaluated}/${summary.positions} posiciones · precisión ${summary.accuracyWhite?.toFixed(1) ?? "—"}%/${summary.accuracyBlack?.toFixed(1) ?? "—"}%`
          : `✗ Partida ${job.gameId}: ${summary.error ?? "fallo del motor"}`
      );
      if (ok) processed++;
      else failed++;
    } catch (err) {
      // Error inesperado (motor no disponible, JSON dañado…): trabajo fallido
      // con el motivo; la partida queda marcada por analyzeGameNow o aquí.
      const message = err instanceof Error ? err.message : String(err);
      await prisma.analysisJob.update({
        where: { id: job.id },
        data: {
          status: "failed",
          error: message.slice(0, 500),
          finishedAt: new Date(),
          updatedAt: new Date(),
        },
      }).catch(() => undefined);
      await prisma.game.update({
        where: { id: job.gameId },
        data: { analysisStatus: "failed", analysisError: message.slice(0, 500), analyzedAt: new Date() },
      }).catch(() => undefined);
      console.error(`✗ Trabajo #${job.id}: ${message}`);
      failed++;
    }
  }

  console.log(
    `\nWorker terminado: ${processed} partida(s) analizada(s)${failed > 0 ? `, ${failed} fallida(s)` : ""}.`
  );
  await prisma.$disconnect();
}

main()
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect().catch(() => undefined);
    process.exit(1);
  });
