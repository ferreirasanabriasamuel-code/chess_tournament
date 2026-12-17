// ---------------------------------------------------------------------------
// Emite la lista de URL públicas que debe capturar el espejo estático de
// GitHub Pages, derivada SIEMPRE de la base de datos real (partidas,
// torneos, divisiones, enfrentamientos, jugadas destacadas y aperturas).
// Formato de salida: <ruta-de-archivo>\t<url>  (una por línea).
// La URL lleva el prefijo MIRROR_BASE (/chess_tournament) porque el build
// del espejo se hace con basePath y el servidor sirve bajo ese prefijo.
//
// Uso: MIRROR_BASE=/chess_tournament npx tsx scripts/mirror-url-list.ts
// ---------------------------------------------------------------------------

import { PrismaClient } from '@prisma/client'
import { MATCHUP_PAIRINGS } from '../src/lib/queries'

const prisma = new PrismaClient()
const MIRROR_BASE = (process.env.MIRROR_BASE ?? '').replace(/\/$/, '')

async function main() {
  const lines: string[] = []

  const add = (save: string, url: string) => lines.push(`${save}\t${MIRROR_BASE}${url}`)

  // Rutas estáticas
  add('index.html', '/')
  add('partidas.html', '/partidas')
  add('categorias.html', '/categorias')
  add('enfrentamientos.html', '/enfrentamientos')
  // Enfrentamientos: los cuatro pareos definidos en la aplicación
  for (const [codeA, codeB] of MATCHUP_PAIRINGS) {
    const slug = `${codeA}-${codeB}`.toLowerCase()
    add(`enfrentamientos/${slug}.html`, `/enfrentamientos/${slug}`)
  }
  add('jugadas/brillantes.html', '/jugadas/brillantes')
  add('jugadas/errores.html', '/jugadas/errores')
  for (const tipo of ['inaccuracy', 'mistake', 'miss', 'blunder']) {
    add(`jugadas/errores?tipo=${tipo}.html`, `/jugadas/errores?tipo=${tipo}`)
  }
  add('jugadas/aperturas.html', '/jugadas/aperturas')
  // El panel requiere sesión: la demo captura el formulario de acceso
  add('admin.html', '/admin')
  add('admin/login.html', '/admin/login')
  // Página 404 (ruta inexistente deliberada)
  add('404.html', '/pagina-inexistente-para-404')

  // Divisiones
  const divisions = await prisma.division.findMany({ orderBy: { sortOrder: 'asc' } })
  for (const d of divisions) add(`categorias/${d.code}.html`, `/categorias/${d.code}`)

  // Torneos
  const tournaments = await prisma.tournament.findMany({ orderBy: { id: 'asc' } })
  for (const t of tournaments) add(`torneos/${t.id}.html`, `/torneos/${t.id}`)

  // Partidas + enlaces profundos a cada jugada clasificada + filtros ECO
  const games = await prisma.game.findMany({
    orderBy: { id: 'asc' },
    include: { notableMoves: { select: { ply: true } } },
  })
  const ecos = new Set<string>()
  for (const g of games) {
    add(`partidas/${g.id}.html`, `/partidas/${g.id}`)
    for (const nm of g.notableMoves) {
      add(`partidas/${g.id}?ply=${nm.ply}.html`, `/partidas/${g.id}?ply=${nm.ply}`)
    }
    if (g.eco) ecos.add(g.eco)
  }
  for (const eco of ecos) {
    add(`partidas?eco=${encodeURIComponent(eco)}.html`, `/partidas?eco=${encodeURIComponent(eco)}`)
  }

  process.stdout.write(lines.join('\n') + '\n')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
