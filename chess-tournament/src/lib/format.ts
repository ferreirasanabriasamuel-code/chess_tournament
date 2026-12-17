// Utilidades de presentación (fechas, resultados, etiquetas de clasificación).
// Se usan tanto en el servidor como en el cliente (sin dependencias de BD).

import { CLASSIFICATIONS, type ClassificationKey } from './pgn/classifications'

/** Formatea una fecha PGN "2024.05.12" o texto libre "2024-05-12" a "12 may 2024". */
export function formatDate(date?: string | null): string {
  if (!date) return '—'
  const iso = date.replace(/\./g, '-')
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (m) {
    const [y, mo, d] = [parseInt(m[1], 10), parseInt(m[2], 10), parseInt(m[3], 10)]
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
      const meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
      return `${d} ${meses[mo - 1]} ${y}`
    }
    return date.replace(/\./g, '-')
  }
  // Fecha parcial: "2024.05.??" → "may 2024"; "2024" → "2024"
  const mp = iso.match(/^(\d{4})-(\d{2})/)
  if (mp) {
    const meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
    const mo = parseInt(mp[2], 10)
    if (mo >= 1 && mo <= 12) return `${meses[mo - 1]} ${mp[1]}`
    return mp[1]
  }
  return date
}

/** Convierte una fecha (texto libre ISO-like) en clave de ordenación "YYYYMMDD". */
export function sortKeyFromDate(date?: string | null): string {
  if (!date) return '00000000'
  const m = date.match(/(\d{4})[.-]?(\d{2})?[.-]?(\d{2})?/)
  if (!m) return '00000000'
  const y = m[1] ?? '0000'
  const mo = m[2] ?? '00'
  const d = m[3] ?? '00'
  return `${y}${mo}${d}`
}

/** Etiqueta del resultado: "1-0" → "Blancas", "0-1" → "Negras", … */
export function resultLabel(result?: string | null): string {
  switch (result) {
    case '1-0':
      return '1–0 · Ganaron blancas'
    case '0-1':
      return '0–1 · Ganaron negras'
    case '1/2-1/2':
      return '½–½ · Tablas'
    case '*':
      return 'Sin resultado'
    default:
      return result || '—'
  }
}

/** Versión corta del resultado para tablas. */
export function resultShort(result?: string | null): string {
  switch (result) {
    case '1-0':
      return '1–0'
    case '0-1':
      return '0–1'
    case '1/2-1/2':
      return '½–½'
    default:
      return result || '—'
  }
}

export function classificationLabel(key?: string | null): string {
  if (!key) return 'Sin clasificar'
  return CLASSIFICATIONS[key as ClassificationKey]?.label ?? 'Sin clasificar'
}

export function classificationColor(key?: string | null): string {
  if (!key) return 'var(--color-tx3)'
  return CLASSIFICATIONS[key as ClassificationKey]?.color ?? 'var(--color-tx3)'
}

/** Elimina las directivas [%…] de un comentario para mostrarlo limpio. */
export function cleanComment(comment?: string | null): string {
  if (!comment) return ''
  return comment
    .replace(/\[%[^\]]*\]/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim()
}

/** Nombres cortos de división ("C1A" → "1A"). */
export function divisionShort(code: string): string {
  return code.replace(/^C/, '')
}

/** "1A vs 1B" a partir de códigos de división. */
export function matchupLabel(codeA: string, codeB: string): string {
  return `${divisionShort(codeA)} vs ${divisionShort(codeB)}`
}

/** Conversión de eval numérica a proporción para la barra (sigmoide). */
export function evalToWhiteRatio(evalText?: string | null): number | null {
  if (!evalText) return null
  const mate = evalText.match(/^#(-?\d+)$/)
  if (mate) {
    const n = parseInt(mate[1], 10)
    return n > 0 ? 0.97 : n < 0 ? 0.03 : 0.5
  }
  const num = parseFloat(evalText)
  if (Number.isNaN(num)) return null
  return 1 / (1 + Math.exp(-num / 3))
}
