// ---------------------------------------------------------------------------
// Parser PGN para Chess Tournament
//
// Objetivos (según especificación):
//  - Conservar el PGN original (se guarda aparte, nunca se modifica).
//  - Leer encabezados, movimientos, comentarios, NAG, evaluaciones y
//    variantes de la línea principal.
//  - Distinguir DOS sistemas de anotación, sin confundirlos:
//      A) Anotaciones tradicionales (glifos ! ? !! ?? !? ?! y NAG $1–$6):
//         se conservan en la jugada (sanGlyph, nags) y se muestran como
//         símbolo de texto. NUNCA generan clasificaciones.
//      B) Clasificaciones de jugada (brillante … error garrafal): se leen
//         SOLO de comentarios/directivas explícitas del PGN o de valores
//         ya almacenados en la base de datos. Nada se inventa.
//  - Tolerar formatos reales de herramientas de análisis (lichess
//    [%eval …], directivas [%classification …], anotadores clásicos).
//  - Dividir archivos multi-partida sin perder la separación.
//  - Nunca descartar comentarios: se almacenan en crudo.
//
// Convenciones PGN aplicadas:
//  - Un comentario que SIGUE a una jugada pertenece a esa jugada.
//  - Un comentario que va tras un número de jugada (p. ej. "2. {texto} Nf3")
//    pertenece a la jugada siguiente.
//  - Los NAG ($n) siempre siguen a la jugada que anotan.
//  - Las variantes "( … )" siguen a la jugada de la que alternan y se
//    conservan en crudo (no se reproducen inicialmente).
// ---------------------------------------------------------------------------

import { Chess } from 'chess.js'
import {
  detectClassification,
  splitSanGlyph,
  type ClassificationKey,
  type ClassificationSource,
} from './classifications'

// El hash anti-duplicados es ASÍNCRONO (Web Crypto): el mismo código funciona
// en el navegador (panel) y en Node ≥ 18 (semilla, worker) sin node:crypto.
export { pgnHash } from './hash'

export interface ParsedMove {
  ply: number // 1-based (1 = primera media-jugada)
  moveNumber: number // número de jugada (1, 2, 3…)
  color: 'white' | 'black'
  san: string // SAN limpio (sin glifos)
  sanGlyph?: string // glifo pegado al SAN ("", "?!", …)
  from: string // casilla de origen (p. ej. "e2")
  to: string // casilla de destino (p. ej. "e4")
  fenBefore: string
  fenAfter: string
  nags: number[] // NAGs numéricos tal cual (anotaciones tradicionales, sistema A)
  comment?: string // comentario completo en crudo (incluye directivas)
  evalText?: string // "+0.35" | "-1.20" | "#3" | "#-2"
  /** Evaluación que trajo el PGN ORIGINAL (se conserva cuando el motor
   *  recalcula evalText, para no perder el dato de la fuente). */
  pgnEvalText?: string
  classification?: ClassificationKey // solo de fuentes reales (sistema B)
  classificationSource?: ClassificationSource // 'directive' | 'comment' | 'manual' | 'engine'
  variations: string[] // texto crudo de variantes "( … )", conservado
  isCheck: boolean
  isMate: boolean
  checkSquare?: string // casilla del rey en jaque (para resaltarlo)
  /** Datos del análisis con motor (Stockfish), presentes solo si la partida
   *  fue analizada. Ver src/lib/analysis/classify.ts. */
  engine?: EngineAnalysisData
}

/** Datos que el análisis con Stockfish guarda para cada media-jugada. Todas
 *  las evaluaciones están NORMALIZADAS a la perspectiva de blancas.
 *  La convención de evalText: "+1.25" ventaja blanca, "-0.80" ventaja negra,
 *  "0.00" igualdad, "#3" mate de blancas en 3, "#-2" mate de negras en 2. */
export interface EngineAnalysisData {
  /** Evaluación (cp, blancas) de la posición ANTES de la jugada. */
  evalBeforeCp: number
  /** Evaluación (cp, blancas) de la posición DESPUÉS de la jugada. */
  evalAfterCp: number
  /** Pérdida de ventaja en cp desde la perspectiva del jugador que movió. */
  lossCp: number
  /** ¿La jugada coincide con la mejor del motor para la posición anterior? */
  isBestMatch: boolean
  /** Mejor jugada del motor para la posición ANTES (SAN) y su forma UCI. */
  bestMoveSan?: string
  bestMoveUci?: string
  /** Segunda mejor (SAN) y su ventaja (cp del jugador, tras normalizar):
   *  permite justificar «gran jugada» / «fallo» con la alternativa real. */
  secondBestSan?: string
  secondBestLossCp?: number
  /** Sacrificio material real detectado en la casilla de destino (SEE, cp).
   *  Presente solo si es ≥ 100 (umbral de jugada brillante). */
  sacrificedCp?: number
  /** Profundidad UCI alcanzada en la posición anterior (normalmente 10). */
  depth: number
}

export interface ParsedGame {
  headers: Record<string, string>
  moves: ParsedMove[]
  result: string
  initialFen?: string // si el PGN empieza desde una posición (header FEN)
  warnings: string[]
  errors: string[]
}

export interface RawGameBlock {
  headers: Record<string, string>
  movetext: string
  /** Texto ORIGINAL del bloque (encabezados + texto de jugadas, sin tocar). */
  raw: string
}

const RESULT_TOKENS = new Set(['1-0', '0-1', '1/2-1/2', '*'])

// ---------------------------------------------------------------------------
// 1) División de un archivo multi-partida en bloques { headers, movetext }
// ---------------------------------------------------------------------------

export function splitPgnGames(raw: string): RawGameBlock[] {
  const text = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n')
  const lines = text.split('\n')
  const games: RawGameBlock[] = []
  let current: RawGameBlock | null = null
  let inMovetext = false

  const headerRe = /^\s*\[\s*(\w+)\s+"(.*)"\s*\]\s*$/

  for (const line of lines) {
    const m = line.match(headerRe)
    if (m) {
      // Una línea de encabezado tras texto de jugadas ⇒ comienza una partida nueva
      if (inMovetext && current) {
        games.push(current)
        current = null
        inMovetext = false
      }
      if (!current) current = { headers: {}, movetext: '', raw: '' }
      current.headers[m[1]] = m[2]
      current.raw += line + '\n'
    } else {
      if (!current) current = { headers: {}, movetext: '', raw: '' }
      current.movetext += line + '\n'
      current.raw += line + '\n'
      if (line.trim().length > 0) inMovetext = true
    }
  }
  if (current) games.push(current)
  return games.filter((g) => Object.keys(g.headers).length > 0 || g.movetext.trim().length > 0)
}

// ---------------------------------------------------------------------------
// 2) Tokenizador del texto de jugadas
// ---------------------------------------------------------------------------

type Token =
  | { type: 'move'; text: string }
  | { type: 'number'; text: string }
  | { type: 'comment'; text: string }
  | { type: 'nag'; value: number }
  | { type: 'variation'; text: string }
  | { type: 'result'; text: string }
  | { type: 'other'; text: string }

function tokenizeMovetext(movetext: string): { tokens: Token[]; errors: string[] } {
  const tokens: Token[] = []
  const errors: string[] = []
  let i = 0
  const n = movetext.length

  const isSpace = (c: string) => ' \t\n\r\f\v'.includes(c)
  const isDigit = (c: string) => c >= '0' && c <= '9'

  while (i < n) {
    const c = movetext[i]
    if (isSpace(c)) {
      i++
      continue
    }
    // Comentario { … } — admite llaves anidadas por seguridad
    if (c === '{') {
      let depth = 1
      let j = i + 1
      while (j < n && depth > 0) {
        if (movetext[j] === '{') depth++
        else if (movetext[j] === '}') depth--
        if (depth === 0) break
        j++
      }
      if (depth > 0) {
        errors.push('Comentario sin cerrar "{"')
        tokens.push({ type: 'comment', text: movetext.slice(i + 1) })
        i = n
      } else {
        tokens.push({ type: 'comment', text: movetext.slice(i + 1, j) })
        i = j + 1
      }
      continue
    }
    // Comentario de línea "; …" hasta el final de línea
    if (c === ';') {
      let j = movetext.indexOf('\n', i)
      if (j === -1) j = n
      tokens.push({ type: 'comment', text: movetext.slice(i + 1, j) })
      i = j
      continue
    }
    // Variante "( … )" — se conserva el texto crudo completo
    if (c === '(') {
      let depth = 1
      let j = i + 1
      while (j < n && depth > 0) {
        if (movetext[j] === '(') depth++
        else if (movetext[j] === ')') depth--
        if (depth === 0) break
        j++
      }
      if (depth > 0) {
        errors.push('Variante sin cerrar "("')
        tokens.push({ type: 'variation', text: movetext.slice(i) })
        i = n
      } else {
        tokens.push({ type: 'variation', text: movetext.slice(i, j + 1) })
        i = j + 1
      }
      continue
    }
    // NAG numérico "$3"
    if (c === '$') {
      let j = i + 1
      while (j < n && isDigit(movetext[j])) j++
      if (j === i + 1) {
        errors.push('NAG sin valor')
        j++
      } else {
        tokens.push({ type: 'nag', value: parseInt(movetext.slice(i + 1, j), 10) })
      }
      i = j
      continue
    }
    // Token genérico hasta el siguiente espacio o carácter especial
    let j = i
    let token = ''
    while (j < n && !isSpace(movetext[j]) && '{}();$'.indexOf(movetext[j]) === -1) {
      token += movetext[j]
      j++
    }
    if (token.length === 0) {
      i++
      continue
    }
    if (RESULT_TOKENS.has(token)) {
      tokens.push({ type: 'result', text: token })
      i = j
      continue
    }
    // Número de jugada: "12", "12.", "12..."
    if (/^\d+\.*$/.test(token)) {
      tokens.push({ type: 'number', text: token })
      i = j
      continue
    }
    tokens.push({ type: 'move', text: token })
    i = j
  }
  return { tokens, errors }
}

// ---------------------------------------------------------------------------
// 3) Extracción de evaluaciones de los comentarios
// ---------------------------------------------------------------------------

/**
 * Formatos reconocidos (sin descartar el comentario original):
 *   [%eval 0.35]  [%eval -1.2]  [%eval #3]  [%eval #-2]   (lichess y derivados)
 *   eval 0.35 / eval: +0.3 / Evaluación: -2.4             (texto plano)
 */
export function extractEval(comment: string): string | undefined {
  const directive = comment.match(/\[%eval\s+([+#-]?[\d.]+|#-?\d+)\]/i)
  if (directive) return normalizeEvalText(directive[1])
  const plain = comment.match(/\b(?:eval(?:uaci[oó]n)?)\s*[:=]?\s*([+-]?\d+(?:\.\d+)?|#-?\d+)/i)
  if (plain) return normalizeEvalText(plain[1])
  return undefined
}

function normalizeEvalText(raw: string): string {
  const t = raw.trim().replace(/^\+/, '')
  if (t.startsWith('#')) {
    const mate = t.slice(1)
    return mate.startsWith('-') ? `#-${parseInt(mate.slice(1), 10)}` : `#${parseInt(mate, 10)}`
  }
  const num = parseFloat(t)
  if (Number.isNaN(num)) return t
  return (num > 0 ? '+' : num < 0 ? '' : '') + num.toFixed(2).replace(/0$/, '')
}

// ---------------------------------------------------------------------------
// 4) Parser principal de una partida
// ---------------------------------------------------------------------------

/** Limpia un token SAN para chess.js (quita glifos y rarezas). */
function cleanSan(token: string): { san: string; glyph?: string } {
  const { san, glyph } = splitSanGlyph(token)
  let s = san.replace(/e\.p\./gi, '')
  s = s.replace(/^0-0-0$/, 'O-O-O').replace(/^0-0$/, 'O-O')
  return { san: s, glyph }
}

/** Casilla del rey que está en jaque en la posición actual (si la hay). */
function findCheckSquare(chess: Chess): string | undefined {
  if (!chess.isCheck()) return undefined
  const turn = chess.turn() // el jugador que está en jaque
  const board = chess.board()
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const sq = board[r][f]
      if (sq && sq.type === 'k' && sq.color === turn) {
        return String.fromCharCode(97 + f) + (8 - r)
      }
    }
  }
  return undefined
}

export function parsePgnGame(block: RawGameBlock): ParsedGame {
  const warnings: string[] = []
  const errors: string[] = []
  const headers = { ...block.headers }
  const { tokens, errors: tokenErrors } = tokenizeMovetext(block.movetext)
  errors.push(...tokenErrors)

  // Posición inicial (normal o FEN del encabezado)
  const chess = new Chess()
  const initialFen = headers['FEN']
  if (initialFen) {
    try {
      chess.load(initialFen)
    } catch {
      warnings.push(`FEN inicial no válido ("${initialFen}"); se usa la posición inicial estándar.`)
      delete headers['FEN']
    }
  }

  const moves: ParsedMove[] = []
  const gameComments: string[] = [] // comentarios que no pertenecen a ninguna jugada
  let pendingComment: string | undefined // comentario que anticipa una jugada
  let result = headers['Result'] ?? '*'
  let ply = 0
  let moveNumber = 1

  // ¿El último token fue una jugada (o anotación suya)? → los comentarios
  // siguientes pertenecen a la ÚLTIMA jugada; si no, van a la siguiente.
  let lastWasMoveLike = false
  // ¿Se ha visto ya un número de jugada o un movimiento? Si no, un comentario
  // inicial "{ … }" se considera comentario general de la partida.
  let seenMoveStructure = false

  const attachCommentToLastMove = (text: string) => {
    const last = moves[moves.length - 1]
    if (!last) return false
    last.comment = last.comment ? `${last.comment} ${text}` : text
    if (!last.evalText) last.evalText = extractEval(text)
    if (!last.classification) {
      const det = detectClassification({ comment: last.comment })
      if (det) {
        last.classification = det.classification
        last.classificationSource = det.source
      }
    }
    return true
  }

  for (const token of tokens) {
    switch (token.type) {
      case 'comment': {
        const text = token.text.trim()
        if (text.length === 0) break
        if (lastWasMoveLike) {
          // Convención PGN: el comentario sigue a la jugada a la que anota
          if (!attachCommentToLastMove(text)) {
            pendingComment = pendingComment ? `${pendingComment} ${text}` : text
          }
        } else if (!seenMoveStructure && moves.length === 0) {
          // Comentario antes de cualquier estructura de jugada → comentario general
          gameComments.push(text)
        } else {
          // Comentario antes de la jugada (tras un número o al inicio)
          pendingComment = pendingComment ? `${pendingComment} ${text}` : text
        }
        break
      }
      case 'nag': {
        if (moves.length > 0 && lastWasMoveLike) {
          // Anotación tradicional (sistema A): se conserva para mostrarla
          // como símbolo. NO genera clasificación (sistema B).
          moves[moves.length - 1].nags.push(token.value)
        }
        // NAG antes de la primera jugada: caso raro, se ignora como anotación
        break
      }
      case 'variation': {
        // La variante sigue a la jugada de la que es alternativa → se conserva en crudo
        if (moves.length > 0) {
          moves[moves.length - 1].variations.push(token.text.trim())
        } else {
          gameComments.push(token.text.trim())
        }
        seenMoveStructure = true
        // Tras una variante, un comentario sigue refiriéndose a la jugada anterior
        break
      }
      case 'result': {
        result = token.text
        break
      }
      case 'number': {
        const num = parseInt(token.text, 10)
        if (!Number.isNaN(num) && num >= 1 && num <= 500) moveNumber = num
        lastWasMoveLike = false // "3. {comentario} Ne5" → el comentario va a Ne5
        seenMoveStructure = true
        break
      }
      case 'move': {
        // Glifo de anotación suelto tras una jugada ("Nf3 !?"): misma
        // convención PGN que el NAG, se asocia a la jugada anterior en vez
        // de tratarlo como movimiento ilegal (hacia fallar toda la partida).
        if (moves.length > 0 && lastWasMoveLike && /^[!?]{1,2}$/.test(token.text)) {
          // Anotación tradicional suelta (sistema A): se conserva para
          // mostrarla como símbolo. NO genera clasificación (sistema B).
          const last = moves[moves.length - 1]
          if (!last.sanGlyph) last.sanGlyph = token.text
          break
        }
        const { san, glyph } = cleanSan(token.text)
        const color: 'white' | 'black' = chess.turn() === 'w' ? 'white' : 'black'
        const fenBefore = chess.fen()
        let ok = false
        try {
          chess.move(san)
          ok = true
        } catch {
          try {
            const legal = chess.moves({ verbose: true })
            const candidate = san.replace(/[+#]+$/, '').replace(/[!?]+$/, '')
            const match = legal.find((m) => m.san.replace(/[+#]/g, '') === candidate)
            if (match) {
              chess.move(match.san)
              ok = true
            }
          } catch {
            ok = false
          }
        }
        if (!ok) {
          errors.push(`Movimiento no válido en la media-jugada ${ply + 1}: "${token.text}"`)
          return {
            headers,
            moves,
            result,
            initialFen,
            warnings: [
              ...warnings,
              'La partida queda truncada en este punto. Revisa el PGN original.',
            ],
            errors,
          }
        }
        ply += 1
        const comment = pendingComment
        pendingComment = undefined
        const evalText = comment ? extractEval(comment) : undefined
        const det = detectClassification({ comment })
        const lastVerbose = chess.history({ verbose: true }).slice(-1)[0]
        moves.push({
          ply,
          moveNumber,
          color,
          san: chess.history().slice(-1)[0],
          sanGlyph: glyph,
          from: lastVerbose?.from ?? '',
          to: lastVerbose?.to ?? '',
          fenBefore,
          fenAfter: chess.fen(),
          nags: [],
          comment,
          evalText,
          classification: det?.classification,
          classificationSource: det?.source,
          variations: [],
          isCheck: chess.isCheck(),
          isMate: chess.isCheckmate(),
          checkSquare: findCheckSquare(chess),
        })
        lastWasMoveLike = true
        seenMoveStructure = true
        break
      }
      case 'other': {
        // Marcas raras de exportadores: se ignoran sin descartar el resto
        break
      }
    }
  }

  // Avisos de datos ausentes (no bloquean la importación)
  if (!headers['White'] || headers['White'] === '?') warnings.push('Falta el nombre de blancas.')
  if (!headers['Black'] || headers['Black'] === '?') warnings.push('Falta el nombre de negras.')
  if (!headers['Date'] || /^\?{4}/.test(headers['Date'])) warnings.push('Falta la fecha.')
  if (result === '*') warnings.push('Resultado sin determinar ("*").')
  const classified = moves.filter((m) => m.classification).length
  if (classified === 0) {
    warnings.push(
      'El PGN no contiene clasificaciones de jugadas: el análisis con motor las asignará automáticamente tras la importación.'
    )
  }
  if (gameComments.length > 0 || pendingComment) {
    const extra = [...gameComments, pendingComment].filter(Boolean).join('\n')
    if (extra) headers['__gameComments'] = extra
  }

  return { headers, moves, result, initialFen, warnings, errors }
}

/** Conveniente: parsear un PGN completo (puede contener varias partidas). */
export function parsePgn(raw: string): ParsedGame[] {
  return splitPgnGames(raw).map(parsePgnGame)
}
