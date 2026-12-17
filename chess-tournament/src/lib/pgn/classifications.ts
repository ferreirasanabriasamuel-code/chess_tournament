// ---------------------------------------------------------------------------
// Sistema de clasificación de jugadas
//
// Las clasificaciones NUNCA se calculan en esta web: se leen de las
// anotaciones ya presentes en los PGN (NAG, glifos o comentarios).
// Si un movimiento no tiene anotación, permanece "sin clasificar".
// ---------------------------------------------------------------------------

export const CLASSIFICATION_KEYS = [
  'brilliant',
  'great',
  'best',
  'excellent',
  'good',
  'book',
  'inaccuracy',
  'mistake',
  'miss',
  'blunder',
] as const

export type ClassificationKey = (typeof CLASSIFICATION_KEYS)[number]

export interface ClassificationMeta {
  key: ClassificationKey
  label: string // etiqueta en español (idioma de la interfaz)
  order: number // orden de severidad/valor
  color: string // color del indicador (discreto)
  kind: 'positive' | 'neutral' | 'negative' | 'outstanding'
}

export const CLASSIFICATIONS: Record<ClassificationKey, ClassificationMeta> = {
  brilliant: { key: 'brilliant', label: 'Brillante', order: 0, color: '#26C6DA', kind: 'outstanding' },
  great: { key: 'great', label: 'Gran jugada', order: 1, color: '#5C7CFA', kind: 'outstanding' },
  best: { key: 'best', label: 'Mejor', order: 2, color: '#66BB6A', kind: 'positive' },
  excellent: { key: 'excellent', label: 'Excelente', order: 3, color: '#8BC34A', kind: 'positive' },
  good: { key: 'good', label: 'Buena', order: 4, color: '#AED581', kind: 'positive' },
  book: { key: 'book', label: 'De libro', order: 5, color: '#A1887F', kind: 'neutral' },
  inaccuracy: { key: 'inaccuracy', label: 'Imprecisión', order: 6, color: '#D9B44A', kind: 'negative' },
  mistake: { key: 'mistake', label: 'Error', order: 7, color: '#E8873B', kind: 'negative' },
  miss: { key: 'miss', label: 'Fallo', order: 8, color: '#EF6C57', kind: 'negative' },
  blunder: { key: 'blunder', label: 'Error garrafal', order: 9, color: '#E5484D', kind: 'negative' },
}

/** Claves consideradas "errores determinantes" (apartado 4.3 B). */
export const ERROR_CLASSIFICATIONS: ClassificationKey[] = ['inaccuracy', 'mistake', 'miss', 'blunder']

/** Claves consideradas "jugadas brillantes" (apartado 4.3 A). */
export const BRILLIANT_CLASSIFICATIONS: ClassificationKey[] = ['brilliant']

// ---------------------------------------------------------------------------
// Detección de clasificación a partir de anotaciones PGN
// ---------------------------------------------------------------------------

/**
 * Mapa de palabras clave (español e inglés) → clasificación.
 * Se buscan en el texto de los comentarios. El orden de comprobación
 * importa: "error garrafal" debe prevalecer sobre "error".
 */
const COMMENT_KEYWORDS: Array<{ pattern: RegExp; classification: ClassificationKey }> = [
  // — Las más específicas primero —
  { pattern: /\berror\s+garrafal/i, classification: 'blunder' },
  { pattern: /\bblunder/i, classification: 'blunder' },
  { pattern: /\bbrilliant/i, classification: 'brilliant' },
  { pattern: /\bbrillante\b/i, classification: 'brilliant' },
  { pattern: /\bgran\s+jugada\b/i, classification: 'great' },
  { pattern: /\bgreat\s+move\b/i, classification: 'great' },
  { pattern: /\bfallo\b/i, classification: 'miss' },
  { pattern: /\bmiss(ed)?\s+move\b/i, classification: 'miss' },
  { pattern: /\bimprecisi[oó]n\b/i, classification: 'inaccuracy' },
  { pattern: /\binaccuracy\b/i, classification: 'inaccuracy' },
  { pattern: /\bmejor\s+jugada\b/i, classification: 'best' },
  { pattern: /\bbest\s+move\b/i, classification: 'best' },
  { pattern: /\bonly\s+move\b/i, classification: 'best' },
  { pattern: /\bexcelente\b/i, classification: 'excellent' },
  { pattern: /\bexcellent\b/i, classification: 'excellent' },
  { pattern: /\bbuena\s+jugada\b/i, classification: 'good' },
  { pattern: /\bgood\s+move\b/i, classification: 'good' },
  { pattern: /\bde\s+libro\b/i, classification: 'book' },
  { pattern: /\bmovimiento\s+de\s+libro\b/i, classification: 'book' },
  { pattern: /\bbook\s+move\b/i, classification: 'book' },
  { pattern: /\bte[oó]rica\b/i, classification: 'book' },
  { pattern: /\berror\b/i, classification: 'mistake' },
  { pattern: /\bmistake\b/i, classification: 'mistake' },
]

/**
 * Mapa NAG numérico → clasificación (PGN estándar: 209 NAGs definidos).
 * Solo se traducen los NAGs de calidad de jugada; los posicionales se ignoran.
 */
const NAG_CLASSIFICATIONS: Record<number, ClassificationKey> = {
  1: 'good', // !
  2: 'mistake', // ?
  3: 'brilliant', // !!
  4: 'blunder', // ??
  5: 'excellent', // !? (jugada interesante)
  6: 'inaccuracy', // ?! (jugada dudosa)
}

/** Glifos que pueden ir pegados al SAN (p. ej. "e4!?"). */
const SAN_GLYPHS = ['!!', '??', '!?', '?!', '!', '?'] as const

export interface AnnotationSource {
  source: 'comment' | 'nag' | 'glyph'
}

/**
 * Determina la clasificación de un movimiento a partir de sus anotaciones.
 * Prioridad: comentario explícito > NAG > glifo. Devuelve null si no hay
 * nada reconocible (movimiento sin clasificar).
 */
export function detectClassification(input: {
  comment?: string
  nags?: number[]
  sanGlyph?: string
}): { classification: ClassificationKey; source: AnnotationSource['source'] } | null {
  // 1) Comentarios con palabras clave (formato más explícito, tiene prioridad)
  if (input.comment) {
    // Se eliminan las directivas [%...] para no confundir "eval" con texto.
    const visibleText = input.comment.replace(/\[%[^\]]*\]/g, ' ')
    for (const kw of COMMENT_KEYWORDS) {
      if (kw.pattern.test(visibleText)) {
        return { classification: kw.classification, source: 'comment' }
      }
    }
  }
  // 2) NAG numérico ($3, $4, …)
  if (input.nags && input.nags.length > 0) {
    for (const nag of input.nags) {
      const cls = NAG_CLASSIFICATIONS[nag]
      if (cls) return { classification: cls, source: 'nag' }
    }
  }
  // 3) Glifo pegado al SAN
  if (input.sanGlyph) {
    switch (input.sanGlyph) {
      case '!!':
        return { classification: 'brilliant', source: 'glyph' }
      case '??':
        return { classification: 'blunder', source: 'glyph' }
      case '!?':
        return { classification: 'excellent', source: 'glyph' }
      case '?!':
        return { classification: 'inaccuracy', source: 'glyph' }
      case '!':
        return { classification: 'good', source: 'glyph' }
      case '?':
        return { classification: 'mistake', source: 'glyph' }
    }
  }
  return null
}

/** Extrae el glifo de un token SAN (p. ej. "Nf3!?" → { san: "Nf3", glyph: "!?" }). */
export function splitSanGlyph(token: string): { san: string; glyph?: string } {
  for (const g of SAN_GLYPHS) {
    if (token.endsWith(g) && token.length > g.length) {
      return { san: token.slice(0, -g.length), glyph: g }
    }
  }
  return { san: token }
}

// ---------------------------------------------------------------------------
// Símbolos de anotación para la interfaz
// ---------------------------------------------------------------------------

/**
 * Equivalencia NAG ↔ símbolo habitual (estándar PGN, NAGs de calidad de
 * jugada): $1 "!", $2 "?", $3 "!!", $4 "??", $5 "!?", $6 "?!".
 * Coincide con NAG_CLASSIFICATIONS: ambas tablas describen la misma
 * anotación, una como clasificación y otra como símbolo.
 */
const NAG_GLYPHS: Record<number, string> = {
  1: '!',
  2: '?',
  3: '!!',
  4: '??',
  5: '!?',
  6: '?!',
}

/**
 * Símbolo de anotación visible de una media-jugada: el glifo pegado al SAN
 * ("Nf3!?") o, en su defecto, el equivalente del primer NAG de calidad
 * ($1–$6) presente en el PGN. No inventa símbolos: si la jugada no tiene
 * ninguna de esas anotaciones, devuelve undefined.
 */
export function annotationGlyph(move: { sanGlyph?: string; nags?: number[] }): string | undefined {
  if (move.sanGlyph) return move.sanGlyph
  if (move.nags && move.nags.length > 0) {
    for (const nag of move.nags) {
      const glyph = NAG_GLYPHS[nag]
      if (glyph) return glyph
    }
  }
  return undefined
}
