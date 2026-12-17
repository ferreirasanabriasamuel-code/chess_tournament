import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, UnauthorizedError } from "@/lib/auth";
import { enqueueAnalysis, getJob, requestCancel, isJobActive } from "@/lib/analysis/jobs";
import { parseId } from "@/lib/validate";
import type { AnalysisStats } from "@/lib/analysis/analyze-game";

async function guard() {
  try {
    await requireAuth()
    return null
  } catch (e) {
    if (e instanceof UnauthorizedError) return NextResponse.json({ error: "No autorizado." }, { status: 401 })
    throw e
  }
}

/**
 * GET /api/admin/games/[id]/analysis
 * Estado del análisis de la partida: columnas persistentes (estado, motor,
 * profundidad, precisión, error) y, si hay un trabajo en marcha en este
 * proceso, su progreso en vivo (posiciones analizadas / total).
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const authError = await guard()
  if (authError) return authError

  const { id } = await params
  const gameId = parseId(id)
  if (Number.isNaN(gameId)) return NextResponse.json({ error: "Identificador no válido." }, { status: 400 })

  const game = await prisma.game.findUnique({
    where: { id: gameId },
    select: {
      id: true,
      white: true,
      black: true,
      plyCount: true,
      analysisStatus: true,
      analysisEngine: true,
      analysisDepth: true,
      analyzedAt: true,
      analysisError: true,
      accuracyWhite: true,
      accuracyBlack: true,
      analysisStats: true,
    },
  })
  if (!game) return NextResponse.json({ error: "Partida no encontrada." }, { status: 404 })

  const job = getJob(gameId)
  const stats: AnalysisStats | null = (() => {
    try {
      return game.analysisStats ? (JSON.parse(game.analysisStats) as AnalysisStats) : null
    } catch {
      return null
    }
  })()

  return NextResponse.json({
    ok: true,
    game,
    stats,
    job: job
      ? {
          status: job.status,
          done: job.done,
          total: job.total,
          cancelRequested: job.cancelRequested,
          error: job.error ?? null,
          summary: job.summary ?? null,
        }
      : null,
    active: isJobActive(gameId),
  })
}

/**
 * POST /api/admin/games/[id]/analysis
 *  - { action: "start" }  → encola (o reencola) el análisis con Stockfish.
 *    Seguro para reintentos: no crea partidas ni duplica trabajos en marcha.
 *  - { action: "cancel" } → solicita la cancelación cooperativa del trabajo.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const authError = await guard()
  if (authError) return authError

  const { id } = await params
  const gameId = parseId(id)
  if (Number.isNaN(gameId)) return NextResponse.json({ error: "Identificador no válido." }, { status: 400 })

  let body: Record<string, unknown>
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Solicitud no válida." }, { status: 400 })
  }

  const game = await prisma.game.findUnique({ where: { id: gameId }, select: { id: true, plyCount: true } })
  if (!game) return NextResponse.json({ error: "Partida no encontrada." }, { status: 404 })

  if (body.action === "start") {
    if (game.plyCount < 1) {
      return NextResponse.json({ error: "La partida no tiene jugadas que analizar." }, { status: 400 })
    }
    const job = enqueueAnalysis(gameId)
    return NextResponse.json({
      ok: true,
      queued: true,
      job: { status: job.status, done: job.done, total: job.total },
    })
  }

  if (body.action === "cancel") {
    const canceled = requestCancel(gameId)
    return NextResponse.json({ ok: canceled, canceled })
  }

  return NextResponse.json({ error: "Acción no válida (start | cancel)." }, { status: 400 })
}
