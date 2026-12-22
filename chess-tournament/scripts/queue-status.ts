// ---------------------------------------------------------------------------
// Estado de la cola de análisis (GitHub Actions / local).
//
// Ejecución:  npx tsx scripts/queue-status.ts    (requiere DATABASE_URL)
//
// Imprime un resumen legible y una línea MÁQUINA que consume el workflow:
//     empty=true   → no hay nada que hacer (el worker no se ejecuta)
//     empty=false  → hay trabajos pendientes o en marcha
// ---------------------------------------------------------------------------

import { prisma } from "../src/lib/prisma";

async function main(): Promise<void> {
  if (!process.env.DATABASE_URL) {
    console.error("Falta DATABASE_URL (cadena PostgreSQL de Supabase).");
    process.exit(1);
  }

  const jobs = await prisma.analysisJob.findMany({
    select: { id: true, gameId: true, status: true, attempts: true, progress: true, total: true, createdAt: true, updatedAt: true, error: true },
    orderBy: { id: "asc" },
  });

  const byStatus = new Map<string, number>();
  for (const j of jobs) byStatus.set(j.status, (byStatus.get(j.status) ?? 0) + 1);

  const pending = byStatus.get("pending") ?? 0;
  const running = byStatus.get("running") ?? 0;
  const done = byStatus.get("done") ?? 0;
  const failed = byStatus.get("failed") ?? 0;
  const empty = pending === 0 && running === 0;

  console.log("Cola de análisis (AnalysisJob)");
  console.log(`  pendientes: ${pending} · en marcha: ${running} · terminados: ${done} · fallidos: ${failed}`);

  const pendingRows = jobs.filter((j) => j.status === "pending" || j.status === "running");
  for (const j of pendingRows.slice(0, 10)) {
    const ageMin = Math.round((Date.now() - j.createdAt.getTime()) / 60000);
    console.log(
      `  → #${j.id} partida ${j.gameId} [${j.status}] ${j.progress}/${j.total} · intento ${j.attempts} · hace ${ageMin} min${j.error ? ` · ${j.error}` : ""}`
    );
  }
  if (pendingRows.length > 10) console.log(`  … y ${pendingRows.length - 10} más`);

  // Línea para el workflow (grep -o 'empty=[a-z]*')
  console.log(`empty=${empty ? "true" : "false"}`);

  await prisma.$disconnect();
}

main()
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect().catch(() => undefined);
    process.exit(1);
  });
