// ---------------------------------------------------------------------------
// Sistema de clasificación de jugadas
//
// En esta web hay DOS sistemas independientes que coexisten sin
// confundirse (decisión de especificación, apartado «anotaciones»):
//
//  A) ANOTACIONES TRADICIONALES (PGN): glifos pegados al SAN ("Nf3!?"),
//     NAG numéricos $1–$6 y su equivalente en símbolo. Se muestran como
//     TEXTO ("!", "?", "!!", "??", "!?", "?!") junto a la jugada, en la
//     lista y en el panel. Nunca generan clasificaciones.
//     → ver `annotationGlyph()`.
//
//  B) CLASIFICACIONES DE JUGADA (estilo Chess.com): brillante, gran
//     jugada, mejor, excelente, buena, de libro, imprecisión, error,
//     fallo y error garrafal. Se muestran como INSIGNIA de color junto a
//     la jugada. Se obtienen SOLO de fuentes reales:
//       1. Directiva explícita del PGN: `[%classification blunder]`.
//       2. Palabras/etiquetas del comentario del PGN («Brillante»,
//          «Best move.», «Imprecisión: …»).
//       3. Valor ya almacenado en la base de datos (importación previa)
//          o registrado manualmente por el administrador.
//       4. Cálculo REAL con motor (Stockfish) durante la importación:
//          fuente 'engine' (ver src/lib/analysis/classify.ts, donde están
//          documentados los umbrales). Con esto la clasificación sí se
//          calcula, pero nunca se INVENTA: cada clave sale de evaluaciones
//          reales guardadas junto a la jugada (engine evals + pérdida).
//     Si una media-jugada no tiene ninguna de esas fuentes, permanece
//     «sin clasificar».
//
// PRIORIDAD: manual > directive > engine > comment. Las clasificaciones del
// administrador nunca se sobrescriben al re-analizar; una directiva explícita
// del PGN tampoco. La clasificación por motor sustituye solo a la ausente o
// a la derivada de palabras de comentario (heurística más débil).
//
// Las clasificaciones NUNCA se derivan de las anotaciones tradicionales
// (A): un «?!» es una anotación, no una «Imprecisión» de Chess.com.
//
// VISUAL: los colores y las marcas de la insignia siguen el lenguaje visual
// de Chesserly (medidos del original): paleta propia y marcas «Excelente»
// = pulgar / «Buena» = ✓. Las categorías, umbrales y criterios de
// clasificación NO cambian: solo la presentación.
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

/** Dibujo que lleva la insignia dentro: texto ("!!"), icono SVG o nada. */
export type BadgeMark = { kind: 'text'; text: string } | { kind: 'icon'; icon: 'check' | 'cross' | 'book' | 'thumb-up' | 'star' } | { kind: 'none' }

export interface ClassificationMeta {
  key: ClassificationKey
  label: string // etiqueta en español (idioma de la interfaz)
  order: number // orden de severidad/valor
  color: string // color de la insignia (paleta Chesserly)
  kind: 'positive' | 'neutral' | 'negative' | 'outstanding'
  mark: BadgeMark // contenido de la insignia
  description: string // explicación breve (tooltip / texto alternativo)
}

export const CLASSIFICATIONS: Record<ClassificationKey, ClassificationMeta> = {
  brilliant: {
    key: 'brilliant', label: 'Brillante', order: 0, color: '#03AEA7', kind: 'outstanding',
    mark: { kind: 'text', text: '!!' },
    description: 'Jugada excepcional, difícil de encontrar para la mayoría.',
  },
  great: {
    key: 'great', label: 'Muy buena', order: 1, color: '#4C8CB5', kind: 'outstanding',
    mark: { kind: 'text', text: '!' },
    description: 'La única jugada que mantiene la posición; el resto pierde.',
  },
  best: {
    key: 'best', label: 'Mejor jugada', order: 2, color: '#6AD13F', kind: 'positive',
    mark: { kind: 'icon', icon: 'star' },
    description: 'La mejor jugada según el PGN o el motor de análisis.',
  },
  excellent: {
    key: 'excellent', label: 'Excelente', order: 3, color: '#90BC36', kind: 'positive',
    mark: { kind: 'icon', icon: 'thumb-up' },
    description: 'Jugada excelente, aunque no necesariamente la única posible.',
  },
  good: {
    key: 'good', label: 'Buena', order: 4, color: '#8EAE83', kind: 'positive',
    mark: { kind: 'icon', icon: 'check' },
    description: 'Jugada correcta y fácil de encontrar.',
  },
  book: {
    key: 'book', label: 'De libro', order: 5, color: '#AD8760', kind: 'neutral',
    mark: { kind: 'icon', icon: 'book' },
    description: 'Jugada teórica de apertura.',
  },
  inaccuracy: {
    key: 'inaccuracy', label: 'Imprecisión', order: 6, color: '#F2BC43', kind: 'negative',
    mark: { kind: 'text', text: '?!' },
    description: 'Entrega parte de la ventaja.',
  },
  mistake: {
    key: 'mistake', label: 'Error', order: 7, color: '#F38800', kind: 'negative',
    mark: { kind: 'text', text: '?' },
    description: 'Entrega una ventaja clara.',
  },
  miss: {
    key: 'miss', label: 'Oportunidad perdida', order: 8, color: '#FF7769', kind: 'negative',
    mark: { kind: 'icon', icon: 'cross' },
    description: 'Había algo mucho mejor.',
  },
  blunder: {
    key: 'blunder', label: 'Error grave', order: 9, color: '#FF0000', kind: 'negative',
    mark: { kind: 'text', text: '??' },
    description: 'Entrega una ventaja decisiva.',
  },
}

/** Claves consideradas "errores determinantes" (apartado 4.3 B). */
export const ERROR_CLASSIFICATIONS: ClassificationKey[] = ['inaccuracy', 'mistake', 'miss', 'blunder']

/** Claves consideradas "jugadas brillantes" (apartado 4.3 A). */
export const BRILLIANT_CLASSIFICATIONS: ClassificationKey[] = ['brilliant']

// ---------------------------------------------------------------------------
// Detección de clasificación a partir del comentario del PGN (sistema B)
// ---------------------------------------------------------------------------

/**
 * Directiva explícita `[%classification clave]` (inglés o español).
 * Es la fuente más fiable: la escribió una persona o una herramienta que
 * conocía la clasificación exacta de la jugada.
 */
const CLASSIFICATION_DIRECTIVE_RE = /\[%\s*classifications?\s*:?\s*([a-záéíóúñ]+)\s*\]/i

/** Claves admitidas en la directiva, con sus equivalentes en español. */
const DIRECTIVE_ALIASES: Record<string, ClassificationKey> = {
  brilliant: 'brilliant', brillante: 'brilliant',
  great: 'great',
  best: 'best', mejor: 'best',
  excellent: 'excellent', excelente: 'excellent',
  good: 'good', buena: 'good',
  book: 'book', libro: 'book',
  inaccuracy: 'inaccuracy', imprecision: 'inaccuracy', imprecisión: 'inaccuracy',
  mistake: 'mistake', error: 'mistake',
  miss: 'miss', fallo: 'miss',
  blunder: 'blunder', garrafal: 'blunder',
}

/**
 * Mapa de palabras clave (español e inglés) → clasificación, para
 * comentarios. El orden de comprobación importa: "error garrafal" debe
 * prevalecer sobre "error".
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
 * Etiquetas de UNA palabra (o dos) que, si constituyen el comentario
 * COMPLETO (sin nada más), clasifican la jugada. Permite leer comentarios
 * breves reales como {Mejor}, {Best.} o {Book} sin producir falsos
 * positivos en comentarios largos de prosa.
 */
const FULL_COMMENT_LABELS: Record<string, ClassificationKey> = {
  brillante: 'brilliant', brilliant: 'brilliant',
  'gran jugada': 'great', great: 'great',
  mejor: 'best', best: 'best', 'la mejor': 'best',
  excelente: 'excellent', excellent: 'excellent',
  buena: 'good', good: 'good', 'buena jugada': 'good',
  libro: 'book', book: 'book', 'de libro': 'book',
  imprecisión: 'inaccuracy', inaccuracy: 'inaccuracy',
  error: 'mistake', mistake: 'mistake',
  fallo: 'miss', miss: 'miss',
  'error garrafal': 'blunder', garrafal: 'blunder', blunder: 'blunder',
}

export type ClassificationSource = 'directive' | 'comment' | 'manual' | 'engine'

/**
 * Determina la clasificación de una media-jugada a partir de su comentario.
 * Prioridad: directiva `[%classification …]` > etiqueta completa (p. ej.
 * «{Mejor}») > palabra clave en el texto. Devuelve null si el comentario
 * no contiene ninguna clasificación reconocible.
 *
 * IMPORTANTE: las anotaciones tradicionales (NAG $1–$6 y glifos !? ??)
 * NO se aceptan aquí; pertenecen al sistema A y se muestran como símbolo
 * de texto con `annotationGlyph()`.
 */
export function detectClassification(input: { comment?: string }): { classification: ClassificationKey; source: ClassificationSource } | null {
  if (!input.comment) return null
  // Se eliminan el resto de directivas [%...] para no confundir "eval"
  // u otros datos con texto de clasificación.
  const visibleText = input.comment.replace(/\[%[^\]]*\]/g, ' ')

  // 1) Directiva explícita (máxima prioridad; no depende del idioma visible)
  const directive = input.comment.match(CLASSIFICATION_DIRECTIVE_RE)
  if (directive) {
    const key = DIRECTIVE_ALIASES[directive[1].toLowerCase()]
    if (key) return { classification: key, source: 'directive' }
  }

  // 2) Etiqueta que constituye el comentario completo («{Mejor}», «{Best.}»)
  const normalized = visibleText
    .toLowerCase()
    .replace(/[¡!¿?.,;:«»"'()…]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (normalized && FULL_COMMENT_LABELS[normalized]) {
    return { classification: FULL_COMMENT_LABELS[normalized], source: 'comment' }
  }

  // 3) Palabra clave dentro de un comentario más largo
  for (const kw of COMMENT_KEYWORDS) {
    if (kw.pattern.test(visibleText)) {
      return { classification: kw.classification, source: 'comment' }
    }
  }
  return null
}

// ---------------------------------------------------------------------------
// Sistema A: anotaciones tradicionales (siempre como símbolo de texto)
// ---------------------------------------------------------------------------

/** Glifos que pueden ir pegados al SAN (p. ej. "e4!?"). */
const SAN_GLYPHS = ['!!', '??', '!?', '?!', '!', '?'] as const

/** Extrae el glifo de un token SAN (p. ej. "Nf3!?" → { san: "Nf3", glyph: "!?" }). */
export function splitSanGlyph(token: string): { san: string; glyph?: string } {
  for (const g of SAN_GLYPHS) {
    if (token.endsWith(g) && token.length > g.length) {
      return { san: token.slice(0, -g.length), glyph: g }
    }
  }
  return { san: token }
}

/**
 * Equivalencia NAG ↔ símbolo habitual (estándar PGN, NAGs de calidad de
 * jugada): $1 "!", $2 "?", $3 "!!", $4 "??", $5 "!?", $6 "?!".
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
 * Símbolo de anotación visible de una media-jugada (sistema A): el glifo
 * pegado al SAN ("Nf3!?") o, en su defecto, el equivalente del primer NAG
 * de calidad ($1–$6) presente en el PGN. No inventa símbolos: si la jugada
 * no tiene ninguna de esas anotaciones, devuelve undefined.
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

/** NAGs de calidad de jugada ($1–$6); el resto son posicionales. */
export function isQualityNag(nag: number): boolean {
  return nag >= 1 && nag <= 6
}
