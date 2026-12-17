// ---------------------------------------------------------------------------
// Validaciones compartidas por las rutas administrativas:
// identificadores, fechas, textos obligatorios y límites de tamaño.
// Todas las funciones devuelven el valor validado o un error explícito;
// ninguna corrige en silencio un dato inválido.
// ---------------------------------------------------------------------------

/** Tamaño máximo aceptado de un PGN (512 KB). */
export const MAX_PGN_CHARS = 512 * 1024

/** Número máximo de partidas por archivo de importación. */
export const MAX_IMPORT_GAMES = 50

/** Id numérico estricto: entero positivo. Devuelve NaN si el valor no es válido. */
export function parseId(value: unknown): number {
  const raw = typeof value === 'number' ? String(value) : String(value ?? '').trim()
  if (!/^\d+$/.test(raw)) return Number.NaN
  const n = Number(raw)
  return Number.isSafeInteger(n) && n > 0 ? n : Number.NaN
}

/**
 * Campo de relación opcional: null, undefined o "" → null (sin vínculo);
 * "3" → 3; cualquier otra cosa → NaN (error). Así un id inválido nunca
 * desvincula silenciosamente un registro.
 */
export function parseOptionalId(value: unknown): number | null {
  if (value === null || value === undefined || String(value).trim() === '') return null
  return parseId(value)
}

export type DateResult =
  | { ok: true; date: string | null; sortDate: string }
  | { ok: false; error: string }

/**
 * Fecha opcional en formato ISO (se aceptan también puntos): "" → null,
 * "2024-05-12", "2024.05" o "2024" → normalizada a guiones. El resto se
 * rechaza con un mensaje claro.
 */
export function parseOptionalDate(value: unknown): DateResult {
  const raw = typeof value === 'string' ? value.trim() : ''
  if (!raw) return { ok: true, date: null, sortDate: '00000000' }
  const m = raw.match(/^(\d{4})(?:[-.](\d{2}))?(?:[-.](\d{2}))?$/)
  if (!m) return { ok: false, error: 'Fecha no válida: usa el formato AAAA-MM-DD.' }
  const [, y, mo = '', d = ''] = m
  if (mo && (Number(mo) < 1 || Number(mo) > 12)) {
    return { ok: false, error: 'Mes no válido.' }
  }
  if (d && (Number(d) < 1 || Number(d) > 31)) {
    return { ok: false, error: 'Día no válido.' }
  }
  return {
    ok: true,
    date: [y, mo, d].filter(Boolean).join('-'),
    sortDate: `${y}${mo || '00'}${d || '00'}`,
  }
}

export type TextResult = { ok: true; value: string } | { ok: false; error: string }

/** Texto obligatorio: no vacío y dentro del límite de longitud. */
export function requiredText(value: unknown, max: number, field: string): TextResult {
  const s = typeof value === 'string' ? value.trim() : ''
  if (!s) return { ok: false, error: `El campo «${field}» es obligatorio.` }
  if (s.length > max) return { ok: false, error: `El campo «${field}» no puede superar ${max} caracteres.` }
  return { ok: true, value: s }
}

/** Texto opcional: "" o ausente → null; recortado a longitud máxima. */
export function capText(value: unknown, max: number): string | null {
  const s = typeof value === 'string' ? value.trim() : ''
  return s ? s.slice(0, max) : null
}
