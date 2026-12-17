// Utilidad compartida por las páginas de jugadas destacadas:
// lee el JSON de movimientos almacenado en Game.moves con tolerancia a fallos.

import type { ParsedMove } from "@/lib/pgn/parser"

export function JSONparseMoves(json: string): ParsedMove[] {
  try {
    const data = JSON.parse(json) as { moves?: ParsedMove[] }
    return Array.isArray(data.moves) ? data.moves : []
  } catch {
    return []
  }
}
