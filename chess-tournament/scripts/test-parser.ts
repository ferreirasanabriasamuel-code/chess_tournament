// Batería de pruebas del parser PGN con formatos reales de anotación.
// Ejecutar: npx tsx scripts/test-parser.ts

import { parsePgn, pgnHash, type ParsedGame } from '../src/lib/pgn/parser'
import { annotationGlyph } from '../src/lib/pgn/classifications'

let passed = 0
let failed = 0

function check(name: string, cond: boolean, detail?: string) {
  if (cond) {
    passed++
    console.log(`  ✓ ${name}`)
  } else {
    failed++
    console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`)
  }
}

function summary(g: ParsedGame) {
  return g.moves
    .map(
      (m) =>
        `${m.moveNumber}${m.color === 'white' ? '.' : '...'} ${m.san}${m.sanGlyph ?? ''}[${m.classification ?? '-'}${m.evalText ? ` ${m.evalText}` : ''}]`
    )
    .join(' ')
}

// ---------------------------------------------------------------------------
console.log('\n[1] PGN clásico con glifos y comentarios en español (Opera, 1858)')
// ---------------------------------------------------------------------------
{
  const pgn = `[Event "Torneo DEMO"]
[Site "La Habana DEMO"]
[Date "2024.03.10"]
[Round "1"]
[White "Morphy"]
[Black "Duque de Brunswick y Conde Isouard"]
[Result "1-0"]

1. e4 e5 2. Nf3 d6 3. d4 {De libro} Bg4?! {Imprecisión: desarrolla el alfil a una casilla pasiva} 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3! {Buena jugada: presión inmediata} Qe7 8. Nc3 c6 9. Bg5 {Excelente} b5 10. Nxb5!! {Brillante} cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7! {Gran jugada} Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+!! {Brillante} Nxb8 17. Rd8# 1-0`

  const games = parsePgn(pgn)
  check('una partida', games.length === 1)
  const g = games[0]
  // índices: e4[0] e5[1] Nf3[2] d6[3] d4[4] Bg4[5] dxe5[6] Bxf3[7] Qxf3[8] dxe5[9]
  // Bc4[10] Nf6[11] Qb3[12] Qe7[13] Nc3[14] c6[15] Bg5[16] b5[17] Nxb5[18] cxb5[19]
  // Bxb5[20] Nbd7[21] O-O-O[22] Rd8[23] Rxd7[24] Rxd7[25] Rd1[26] Qe6[27] Bxd7[28]
  // Nxd7[29] Qb8+[30] Nxb8[31] Rd8#[32]
  check('33 plies', g.moves.length === 33, `got ${g.moves.length}`)
  check('3.d4 clasificado "book"', g.moves[4].classification === 'book', g.moves[4].classification)
  check('3...Bg4?! clasificado "inaccuracy"', g.moves[5].classification === 'inaccuracy', g.moves[5].classification)
  check('7.Qb3! clasificado "good"', g.moves[12].classification === 'good', g.moves[12].classification)
  check('9.Bg5 clasificado "excellent"', g.moves[16].classification === 'excellent', g.moves[16].classification)
  check('10.Nxb5!! clasificado "brilliant"', g.moves[18].classification === 'brilliant', g.moves[18].classification)
  check('13.Rxd7! clasificado "great" (comentario)', g.moves[24].classification === 'great', g.moves[24].classification)
  check('16.Qb8+!! brillante', g.moves[30].classification === 'brilliant', g.moves[30].classification)
  check('mate final detectado', g.moves[32].isMate === true)
  check('resultado 1-0', g.result === '1-0')
  check('comentario conservado', (g.moves[5].comment ?? '').includes('Imprecisión'))
  check('sin errores', g.errors.length === 0, g.errors.join('; '))
  console.log('    ' + summary(g).slice(0, 160) + ' …')
}

// ---------------------------------------------------------------------------
console.log('\n[2] Formato lichess con [%eval], glifos y comentarios EN')
// ---------------------------------------------------------------------------
{
  const pgn = `[Event "Rated blitz game"]
[Site "https://lichess.org/AAAAAAAA"]
[Date "2024.01.15"]
[White "PlayerOne"]
[Black "PlayerTwo"]
[Result "1-0"]
[ECO "C20"]
[Opening "King's Pawn Opening"]

1. e4 { [%eval 0.3] } 1... e5 { [%eval 0.2] } 2. Bc4 { [%eval 0.3] } 2... Nc6 { [%eval 0.2] } 3. Qh5?! { [%eval -0.1] Inaccuracy. } 3... Nf6?? { [%eval 4.5] Blunder. } 4. Qxf7# { [%eval #1] Brilliant! } 1-0`

  const g = parsePgn(pgn)[0]
  // índices: e4[0] e5[1] Bc4[2] Nc6[3] Qh5[4] Nf6[5] Qxf7#[6]
  check('eval de 1.e4 = +0.3', g.moves[0].evalText === '+0.3', g.moves[0].evalText)
  check('3.Qh5?! imprecisión (glifo)', g.moves[4].classification === 'inaccuracy', g.moves[4].classification)
  check('3...Nf6?? error garrafal (comentario EN)', g.moves[5].classification === 'blunder', g.moves[5].classification)
  check('4.Qxf7# brillante + mate', g.moves[6].classification === 'brilliant' && g.moves[6].isMate, `${g.moves[6]?.classification}`)
  check('eval de mate "#1"', g.moves[6].evalText === '#1', g.moves[6].evalText)
  check('7 plies', g.moves.length === 7, `got ${g.moves.length}`)
  check('ECO leído', g.headers['ECO'] === 'C20')
  check('opening leída', g.headers['Opening'] === "King's Pawn Opening")
  check('sin errores', g.errors.length === 0, g.errors.join('; '))
}

// ---------------------------------------------------------------------------
console.log('\n[3] NAG numérico ($n) — formato export estándar')
// ---------------------------------------------------------------------------
{
  const pgn = `[Event "NAG test"]
[White "A"]
[Black "B"]
[Result "1/2-1/2"]

1. e4 $1 e5 $1 2. Nf3 $5 Nc6 $6 3. Bb5 $3 a6 $2 4. Ba4 Nf6 5. O-O $146 Be7 1/2-1/2`

  const g = parsePgn(pgn)[0]
  check('1.e4 $1 → good', g.moves[0].classification === 'good', g.moves[0].classification)
  check('2.Nf3 $5 (!?) → excellent', g.moves[2].classification === 'excellent', g.moves[2].classification)
  check('2...Nc6 $6 (?!) → inaccuracy', g.moves[3].classification === 'inaccuracy', g.moves[3].classification)
  check('3.Bb5 $3 (!!) → brilliant', g.moves[4].classification === 'brilliant', g.moves[4].classification)
  check('3...a6 $2 (?) → mistake', g.moves[5].classification === 'mistake', g.moves[5].classification)
  check('NAG $146 (posicional) sin clasificación', g.moves[8].classification === undefined)
  check('empate leído', g.result === '1/2-1/2')
}

// ---------------------------------------------------------------------------
console.log('\n[4] Variantes conservadas en crudo')
// ---------------------------------------------------------------------------
{
  const pgn = `[Event "Variations test"]
[White "Kasparov"]
[Black "Karpov"]
[Result "1-0"]

1. e4 c5 2. Nf3 (2. c3 Nc6 3. d4 cxd4 4. cxd4 Nxd4) 2... d6 3. d4 {comentario con variante} (3. Bb5+ Bd7 4. Bxd7+ Qxd7) 3... cxd4 4. Nxd4 Nf6 1-0`

  const g = parsePgn(pgn)[0]
  check('variante en 2.Nf3 (ply 2) conservada', (g.moves[2].variations[0] ?? '').includes('2. c3 Nc6'))
  check('variante en 3.d4 (ply 4) conservada', (g.moves[4].variations[0] ?? '').includes('3. Bb5+'))
  check('variación no rompe la línea principal', g.moves.length === 8, `got ${g.moves.length}`)
  check('comentario tras 3.d4 pertenece a 3.d4', (g.moves[4].comment ?? '').includes('comentario con variante'))
}

// ---------------------------------------------------------------------------
console.log('\n[5] Archivo multi-partida (3 partidas)')
// ---------------------------------------------------------------------------
{
  const pgn = `[Event "Game 1"]
[White "Alice"]
[Black "Bob"]
[Result "0-1"]

1. f4 e5 2. g4 Qh4# 0-1

[Event "Game 2"]
[White "Carol"]
[Black "Dave"]
[Result "1/2-1/2"]

1. Nf3 Nf6 2. g3 g6 3. Bg2?! {Imprecisión} Bg7 4. Nc3?? {Error garrafal} Nxc3 5. bxc3 1/2-1/2

[Event "Game 3"]
[Site "Sin anotaciones"]
[White "Eve"]
[Black "Frank"]
[Result "*"]

1. d4 d5 2. c4 e6 3. Nc3 Nf6 *`

  const games = parsePgn(pgn)
  check('tres partidas detectadas', games.length === 3, `got ${games.length}`)
  check('partida 1: mate del pastor detectado', games[0].moves[3].isMate === true)
  check('partida 1: resultado correcto', games[0].result === '0-1')
  check('partida 2: imprecisión 3.Bg2?!', games[1].moves[4].classification === 'inaccuracy', games[1].moves[4].classification)
  check('partida 2: error garrafal 4.Nc3??', games[1].moves[6].classification === 'blunder', games[1].moves[6].classification)
  check('partida 3: sin resultado', games[2].result === '*')
  check('partida 3: aviso de clasificaciones ausentes', games[2].warnings.some((w) => w.includes('clasificaciones')))
  const h1 = pgnHash(pgn.split('\n\n')[0])
  const h2 = pgnHash(pgn.split('\n\n')[0])
  check('hash determinista', h1 === h2 && h1.length === 64)
}

// ---------------------------------------------------------------------------
console.log('\n[6] Casos límite y robustez')
// ---------------------------------------------------------------------------
{
  // Comentario de partida antes del primer movimiento
  const pgnA = `[Event "Comentario inicial"]
[White "W"]
[Black "B"]
[Result "1-0"]

{Partida de ejemplo con comentario general} 1. d4 { [%eval 0.5] } Nf6 2. c4 e6 1-0`
  const a = parsePgn(pgnA)[0]
  check('comentario general de partida conservado', (a.headers['__gameComments'] ?? '').includes('Partida de ejemplo'))
  check('comentario tras 1.d4 pertenece a 1.d4', a.moves[0].evalText === '+0.50' || a.moves[0].evalText === '+0.5', a.moves[0].evalText)

  // PGN sin anotaciones
  const pgnB = `[Event "Ruido SAN"]
[White "W"]
[Black "B"]
[Result "1-0"]

1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 d6 8. c3 O-O 9. h3 Na5 10. Bc2 c5 1-0`
  const b = parsePgn(pgnB)[0]
  check('PGN sin anotaciones parsea limpio', b.moves.length === 20 && b.errors.length === 0, `got ${b.moves.length}`)

  // Movimiento ilegal → error, no silencio
  const pgnC = `[Event "Ilegal"]
[White "W"]
[Black "B"]
[Result "*"]

1. e4 e5 2. Ke7 *`
  const c = parsePgn(pgnC)[0]
  check('movimiento ilegal reportado', c.errors.length > 0, JSON.stringify(c.errors))
  check('se conservan los movimientos previos', c.moves.length === 2)

  // Partida desde FEN (estudio/final): mate de dama apoyado por rey
  const pgnD = `[Event "Estudio"]
[White "Blancas"]
[Black "Negras"]
[Result "1-0"]
[SetUp "1"]
[FEN "k7/8/1K6/8/8/8/8/7Q w - - 0 1"]

1. Qh8# 1-0`
  const d = parsePgn(pgnD)[0]
  check('FEN inicial respetado', d.moves.length === 1)
  check('mate desde FEN', d.moves[0].isMate === true)
}

// ---------------------------------------------------------------------------
console.log('\n[7] Partida histórica real (Inmortal, 1851) sin anotaciones')
// ---------------------------------------------------------------------------
{
  const pgn = `[Event "Casual game"]
[Site "London ENG"]
[Date "1851.06.21"]
[White "Adolf Anderssen"]
[Black "Lionel Kieseritzky"]
[Result "1-0"]
[ECO "C33"]
[Opening "King's Gambit Accepted"]

1. e4 e5 2. f4 exf4 3. Bc4 Qh4+ 4. Kf1 b5 5. Bxb5 Nf6 6. Nf3 Qh6 7. d3 Nh5 8. Nh4 Qg5 9. Nf5 c6 10. g4 Nf6 11. Rg1 cxb5 12. h4 Qg6 13. h5 Qg5 14. Qf3 Ng8 15. Bxf4 Qf6 16. Nc3 Bc5 17. Nd5 Qxb2 18. Bd6 Bxg1 19. e5 Qxa1+ 20. Ke2 Na6 21. Nxg7+ Kd8 22. Qf6+ Nxf6 23. Be7# 1-0`
  const g = parsePgn(pgn)[0]
  check('23 jugadas (45 plies) + mate', g.moves.length === 45 && g.moves[44].isMate, `got ${g.moves.length}`)
  check('ECO C33 leído', g.headers['ECO'] === 'C33')
  check('fecha leída', g.headers['Date'] === '1851.06.21')
  check('sin errores', g.errors.length === 0, g.errors.join('; '))
  check('aviso: sin clasificaciones', g.warnings.some((w) => w.includes('clasificaciones')))
}

// ---------------------------------------------------------------------------
console.log('\n[8] Símbolos de anotación para la visualización (glifo ↔ NAG)')
// ---------------------------------------------------------------------------
{
  // Equivalencias NAG $1–$6 ↔ símbolo habitual
  check('annotationGlyph: NAG $1 → "!"', annotationGlyph({ nags: [1] }) === '!')
  check('annotationGlyph: NAG $2 → "?"', annotationGlyph({ nags: [2] }) === '?')
  check('annotationGlyph: NAG $3 → "!!"', annotationGlyph({ nags: [3] }) === '!!')
  check('annotationGlyph: NAG $4 → "??"', annotationGlyph({ nags: [4] }) === '??')
  check('annotationGlyph: NAG $5 → "!?"', annotationGlyph({ nags: [5] }) === '!?')
  check('annotationGlyph: NAG $6 → "?!"', annotationGlyph({ nags: [6] }) === '?!')
  check('annotationGlyph: NAG posicional ($146) no produce símbolo', annotationGlyph({ nags: [146] }) === undefined)
  check('annotationGlyph: sin anotación no produce símbolo', annotationGlyph({}) === undefined)
  check('annotationGlyph: el glifo del SAN tiene prioridad sobre el NAG', annotationGlyph({ sanGlyph: '?!', nags: [1] }) === '?!')

  // Glifo suelto tras la jugada ("Nf3 !?"): antes rompía la partida entera
  const pgn = `[Event "Glifo suelto"]
[White "A"]
[Black "B"]
[Result "1-0"]

1. e4 {comentario inicial} !? e5 2. Nf3 !? Nc6 3. Bb5 a6 4. Ba4 Nf6 1-0`
  const g = parsePgn(pgn)[0]
  check('glifo suelto no genera errores', g.errors.length === 0, g.errors.join('; '))
  check('glifo suelto se asocia a la jugada anterior (1.e4, ply 1)', g.moves[0].sanGlyph === '!?', g.moves[0].sanGlyph)
  check('el comentario de esa jugada no desaparece', (g.moves[0].comment ?? '').includes('comentario inicial'))
  check('glifo no contamina la jugada siguiente (1...e5)', g.moves[1].sanGlyph === undefined)
  check('segundo glifo suelto (2.Nf3, ply 3)', g.moves[2].sanGlyph === '!?' && g.moves[2].classification === 'excellent')
  check('el glifo no salta a 2...Nc6 (ply 4)', g.moves[3].sanGlyph === undefined)
  check('annotationGlyph sobre la jugada parseada coincide con el glifo', annotationGlyph(g.moves[2]) === '!?')

  // NAG: símbolo equivalente disponible para la lista de jugadas
  const pgnNag = `[Event "NAG visual"]
[White "A"]
[Black "B"]
[Result "1/2-1/2"]

1. e4 $1 e5 $1 2. Nf3 $5 Nc6 1/2-1/2`
  const gn = parsePgn(pgnNag)[0]
  check('NAG $1 → símbolo "!" para la lista', annotationGlyph(gn.moves[0]) === '!')
  check('NAG $5 → símbolo "!?" para la lista', annotationGlyph(gn.moves[2]) === '!?')

  // Redondeo JSON (lo que hace storeGame al guardar y getGameForViewer al leer)
  const reloaded = JSON.parse(JSON.stringify(gn.moves)) as typeof gn.moves
  check('el símbolo sobrevive al redondeo JSON (guardar/recargar)', annotationGlyph(reloaded[0]) === '!' && annotationGlyph(reloaded[2]) === '!?')

  // Sin anotaciones: ningún símbolo inventado
  const pgnLimpio = `[Event "Sin anotaciones"]
[White "A"]
[Black "B"]
[Result "*"]

1. d4 d5 2. c4 e6 3. Nc3 Nf6 *`
  const gl = parsePgn(pgnLimpio)[0]
  check('partida sin anotaciones: ningún símbolo inventado', gl.moves.every((m) => annotationGlyph(m) === undefined))
}

console.log(`\n=======================================`)
console.log(`RESULTADO: ${passed} pasan, ${failed} fallan`)
console.log(`=======================================`)
process.exit(failed > 0 ? 1 : 0)
