// ---------------------------------------------------------------------------
// Migración de clasificaciones almacenadas (una sola vez, tras cambiar el
// lector de PGN). Para cada partida:
//   1. Re-analiza el PGN original con el parser ACTUAL (src/lib/pgn/parser.ts).
//   2. Conserva las clasificaciones registradas manualmente por el
//      administrador (fuente "manual" en el JSON).
//   3. Actualiza `Game.moves` (JSON) y reconstruye sus filas NotableMove
//      mediante syncNotableMoves() — la tabla derivada nunca diverge.
//
// Uso (contra la base de datos real, p. ej. custom.db):
//   DATABASE_URL="file:/home/z/my-project/db/custom.db" npx tsx scripts/migrate-classifications.ts
//
// Antes de tocar nada copia la base a db/backups/<nombre>-backup-<fecha>.db.
// ---------------------------------------------------------------------------

import { PrismaClient } from '@prisma/client'
import { reparseGame, syncNotableMoves } from '../src/lib/import'
import type { ParsedMove } from '../src/lib/pgn/parser'
import { copyFileSync, mkdirSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'

const prisma = new PrismaClient()
const url = process.env.DATABASE_URL ?? ''

function classifiedCount(movesJson: string): number {
  try {
    const data = JSON.parse(movesJson) as { moves: ParsedMove[] }
    return (data.moves ?? []).filter((m) => m.classification).length
  } catch {
    return -1
  }
}

function backupPath(): string | null {
  const m = url.match(/^file:(.+?)(\?|$)/)
  if (!m) return null
  const dbFile = m[1]
  const dir = join(dirname(dbFile), 'backups')
  mkdirSync(dir, { recursive: true })
  const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 17)
  const target = join(dir, `${basename(dbFile).replace(/\.db$/, '')}-backup-${stamp}.db`)
  copyFileSync(dbFile, target)
  return target
}

async function main() {
  if (!url) {
    console.error('✗ Falta DATABASE_URL.')
    process.exit(1)
  }
  const games = await prisma.game.findMany({ orderBy: { id: 'asc' } })
  console.log(`Migración de clasificaciones: ${games.length} partida(s) en la base.\n`)

  const backup = backupPath()
  if (backup) console.log(`Copia de seguridad: ${backup}\n`)

  let changed = 0
  let unchanged = 0
  let failed = 0

  for (const game of games) {
    const before = classifiedCount(game.moves)
    const result = await reparseGame(game.id)
    if (!result.ok) {
      failed++
      console.log(`✗ #${game.id} ${game.white} vs ${game.black}: ${result.error}`)
      continue
    }
    const fresh = await prisma.game.findUniqueOrThrow({ where: { id: game.id } })
    const after = classifiedCount(fresh.moves)
    const nmCount = await prisma.notableMove.count({ where: { gameId: game.id } })
    if (before === after) {
      unchanged++
      console.log(`= #${game.id} ${game.white} vs ${game.black}: sin cambios (${after} clasificadas, ${nmCount} filas)`)
    } else {
      changed++
      console.log(`~ #${game.id} ${game.white} vs ${game.black}: ${before} → ${after} clasificadas (${nmCount} filas NotableMove)`)
    }
  }

  console.log(`\nResumen: ${changed} actualizadas · ${unchanged} sin cambios · ${failed} fallos`)

  // Verificación final: la tabla NotableMove debe coincidir con cada JSON.
  let mismatches = 0
  for (const game of await prisma.game.findMany({})) {
    const expected = classifiedCount(game.moves)
    const rows = await prisma.notableMove.count({ where: { gameId: game.id } })
    const sync = await syncNotableMoves(game.id)
    if (!sync.ok || sync.count !== rows || expected !== rows) {
      mismatches++
      console.error(`✗ Desincronización en #${game.id}: JSON=${expected} filas=${rows} sync=${JSON.stringify(sync)}`)
    }
  }
  if (mismatches === 0) console.log('Verificación: NotableMove coincide con Game.moves en todas las partidas ✓')
  else {
    console.error(`Verificación: ${mismatches} partida(s) desincronizadas`)
    process.exit(1)
  }
  if (failed > 0) process.exit(1)
}

main()
  .catch((e) => {
    console.error('✗ Error inesperado:', e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
