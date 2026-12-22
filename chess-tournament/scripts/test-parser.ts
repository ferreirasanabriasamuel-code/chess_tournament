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
  check(
    '3...Bg4?!: anotación "?!" E clasificación "inaccuracy" coexisten',
    g.moves[5].sanGlyph === '?!' && g.moves[5].classification === 'inaccuracy',
    `glyph=${g.moves[5].sanGlyph} cls=${g.moves[5].classification}`
  )
  check('7.Qb3! clasificado "good"', g.moves[12].classification === 'good', g.moves[12].classification)
  check('7.Qb3! conserva el glifo "!"', g.moves[12].sanGlyph === '!', g.moves[12].sanGlyph)
  check('9.Bg5 clasificado "excellent"', g.moves[16].classification === 'excellent', g.moves[16].classification)
  check('10.Nxb5!! clasificado "brilliant"', g.moves[18].classification === 'brilliant', g.moves[18].classification)
  check('10.Nxb5!! conserva el glifo "!!"', g.moves[18].sanGlyph === '!!', g.moves[18].sanGlyph)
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
  check(
    '3.Qh5?!: glifo "?!" + clasificación "inaccuracy" coexisten',
    g.moves[4].sanGlyph === '?!' && g.moves[4].classification === 'inaccuracy',
    `glyph=${g.moves[4].sanGlyph} cls=${g.moves[4].classification}`
  )
  check(
    '3...Nf6??: glifo "??" + clasificación "blunder" (comentario EN) coexisten',
    g.moves[5].sanGlyph === '??' && g.moves[5].classification === 'blunder',
    `glyph=${g.moves[5].sanGlyph} cls=${g.moves[5].classification}`
  )
  check(
    '4.Qxf7# brillante + mate',
    g.moves[6].classification === 'brilliant' && g.moves[6].isMate,
    `${g.moves[6]?.classification}`
  )
  check('eval de mate "#1"', g.moves[6].evalText === '#1', g.moves[6].evalText)
  check('7 plies', g.moves.length === 7, `got ${g.moves.length}`)
  check('ECO leído', g.headers['ECO'] === 'C20')
  check('opening leída', g.headers['Opening'] === "King's Pawn Opening")
  check('sin errores', g.errors.length === 0, g.errors.join('; '))
}

// ---------------------------------------------------------------------------
console.log('\n[3] NAG numérico ($n): anotación tradicional, NUNCA clasificación')
// ---------------------------------------------------------------------------
{
  const pgn = `[Event "NAG test"]
[White "A"]
[Black "B"]
[Result "1/2-1/2"]

1. e4 $1 e5 $1 2. Nf3 $5 Nc6 $6 3. Bb5 $3 a6 $2 4. Ba4 $1 {Best move} Nf6 5. O-O $146 Be7 1/2-1/2`

  const g = parsePgn(pgn)[0]
  // índices: e4[0] e5[1] Nf3[2] Nc6[3] Bb5[4] a6[5] Ba4[6] Nf6[7] O-O[8] Be7[9]
  check('1.e4 $1 (!) muestra símbolo "!" pero NO clasifica', g.moves[0].sanGlyph === undefined && annotationGlyph(g.moves[0]) === '!' && g.moves[0].classification === undefined, `cls=${g.moves[0].classification}`)
  check('2.Nf3 $5 (!?) muestra "!?" pero NO clasifica', annotationGlyph(g.moves[2]) === '!?' && g.moves[2].classification === undefined, `cls=${g.moves[2].classification}`)
  check('2...Nc6 $6 (?!) muestra "?!" pero NO clasifica', annotationGlyph(g.moves[3]) === '?!' && g.moves[3].classification === undefined, `cls=${g.moves[3].classification}`)
  check('3.Bb5 $3 (!!) muestra "!!" pero NO clasifica', annotationGlyph(g.moves[4]) === '!!' && g.moves[4].classification === undefined, `cls=${g.moves[4].classification}`)
  check('3...a6 $2 (?) muestra "?" pero NO clasifica', annotationGlyph(g.moves[5]) === '?' && g.moves[5].classification === undefined, `cls=${g.moves[5].classification}`)
  check(
    '4.Ba4 $1 + {Best move}: glifo "!" E clasificación "best" coexisten',
    g.moves[6].sanGlyph === undefined && annotationGlyph(g.moves[6]) === '!' && g.moves[6].classification === 'best',
    `glyph=${g.moves[6].sanGlyph} cls=${g.moves[6].classification}`
  )
  check('la partida completa no genera clasificaciones desde NAG', g.moves.every((m) => m.classification === undefined || m.classificationSource !== undefined), 'una clasificación sin fuente sería un bug')
  check('NAG $146 (posicional) sin clasificación y sin símbolo', g.moves[8].classification === undefined && annotationGlyph(g.moves[8]) === undefined)
  check('NAGs crudos conservados (1.e4 → [1])', JSON.stringify(g.moves[0].nags) === '[1]', JSON.stringify(g.moves[0].nags))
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
  // pgnHash es async (Web Crypto); tsx compila este script como CJS,
  // así que el await vive en una microtarea.
  void (async () => {
    const h1 = await pgnHash(pgn.split('\n\n')[0])
    const h2 = await pgnHash(pgn.split('\n\n')[0])
    check('hash determinista', h1 === h2 && h1.length === 64)
  })()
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
  check(
    'segundo glifo suelto (2.Nf3, ply 3): símbolo "!?" sin clasificación',
    g.moves[2].sanGlyph === '!?' && g.moves[2].classification === undefined,
    `glyph=${g.moves[2].sanGlyph} cls=${g.moves[2].classification}`
  )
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

// ---------------------------------------------------------------------------
console.log('\n[9] Fuentes explícitas de clasificación: directivas, etiquetas y prosa')
// ---------------------------------------------------------------------------
{
  const pgn = `[Event "Fuentes de clasificación"]
[White "A"]
[Black "B"]
[Result "1/2-1/2"]

1. e4 {[%classification brilliant]} e5 {[%classification blunder]} 2. Nf3 {Mejor} Nc6 {Book} 3. d4 {Excelente.} exd4 {La mejor} 4. Nxd4 {Imprecisión} Nf6 {Gran jugada} 5. Nc3 {Fallo} Be7 {Buena} 6. Be2 {El alfil quedaba mejor aquí, aunque había que calcular varias variantes} O-O 7. O-O {[%classification inaccuracy]} d6 {[%classification inventado]} 1/2-1/2`

  const g = parsePgn(pgn)[0]
  // índices: e4[0] e5[1] Nf3[2] Nc6[3] d4[4] exd4[5] Nxd4[6] Nf6[7] Nc3[8]
  // Be7[9] Be2[10] O-O[11] O-O[12] d6[13]
  check('1.e4: directiva [%classification brilliant] → brilliant', g.moves[0].classification === 'brilliant' && g.moves[0].classificationSource === 'directive', `${g.moves[0].classification}/${g.moves[0].classificationSource}`)
  check('1...e5: directiva → blunder', g.moves[1].classification === 'blunder', g.moves[1].classification)
  check('2.Nf3 {Mejor} (comentario completo) → best', g.moves[2].classification === 'best' && g.moves[2].classificationSource === 'comment', `${g.moves[2].classification}`)
  check('2...Nc6 {Book} → book', g.moves[3].classification === 'book', g.moves[3].classification)
  check('3.d4 {Excelente.} (con puntuación) → excellent', g.moves[4].classification === 'excellent', g.moves[4].classification)
  check('3...exd4 {La mejor} → best', g.moves[5].classification === 'best', g.moves[5].classification)
  check('4.Nxd4 {Imprecisión} → inaccuracy', g.moves[6].classification === 'inaccuracy', g.moves[6].classification)
  check('4...Nf6 {Gran jugada} → great', g.moves[7].classification === 'great', g.moves[7].classification)
  check('5.Nc3 {Fallo} → miss', g.moves[8].classification === 'miss', g.moves[8].classification)
  check('5...Be7 {Buena} → good', g.moves[9].classification === 'good', g.moves[9].classification)
  check(
    '6.Be2 (prosa larga con «mejor») NO se clasifica: no se inventa',
    g.moves[10].classification === undefined,
    g.moves[10].classification
  )
  check('6...O-O sin anotación → sin clasificar', g.moves[11].classification === undefined)
  check('7.O-O: directiva → inaccuracy', g.moves[12].classification === 'inaccuracy', g.moves[12].classification)
  check(
    '7...d6 {[%classification inventado]} (clave desconocida) → sin clasificar',
    g.moves[13].classification === undefined,
    g.moves[13].classification
  )
  check('colores alternos correctos (blancas impares, negras pares)', g.moves[0].color === 'white' && g.moves[1].color === 'black' && g.moves[12].color === 'white' && g.moves[13].color === 'black')
  check('sin errores', g.errors.length === 0, g.errors.join('; '))
}

// ---------------------------------------------------------------------------
console.log('\n[10] Asociación exacta de cada anotación con su media-jugada')
// ---------------------------------------------------------------------------
{
  const pgn = `[Event "Asociación"]
[White "A"]
[Black "B"]
[Result "1-0"]

{Comentario general de la partida: no pertenece a ninguna jugada}
1. e4 {A: sigue a 1.e4} e5 {B: sigue a 1...e5} 2. {C: tras el número, precede a 2.Nf3} Nf3 {D: sigue a 2.Nf3} (2. f4 exf4 3. Bc4 Qh4+ {la variante no desplaza nada}) Nc6 {E: sigue a 2...Nc6 aunque haya variante} 3. Bb5 {F: sigue a 3.Bb5} a6?? {G: solo anotación} 4. Ba4 {[%eval 0.8]} b5?? {H: Error garrafal.} 5. Bb3 Nf6 1-0`

  const g = parsePgn(pgn)[0]
  // índices: e4[0] e5[1] Nf3[2] Nc6[3] Bb5[4] a6[5] Ba4[6] b5[7] Bb3[8] Nf6[9]
  check('ply y color: 1.e4 es ply 1 blancas', g.moves[0].ply === 1 && g.moves[0].color === 'white' && g.moves[0].moveNumber === 1)
  check('ply y color: 1...e5 es ply 2 negras', g.moves[1].ply === 2 && g.moves[1].color === 'black' && g.moves[1].moveNumber === 1)
  check('A pertenece a 1.e4 (no a e5)', (g.moves[0].comment ?? '').includes('A:') && !(g.moves[1].comment ?? '').includes('A:'))
  check('B pertenece a 1...e5', (g.moves[1].comment ?? '').includes('B:'))
  check('C (tras número) y D (tras jugada) acaban ambas en 2.Nf3', (g.moves[2].comment ?? '').includes('C:') && (g.moves[2].comment ?? '').includes('D:'))
  check('la variante se guarda en 2.Nf3 (ply 3) y no crea jugadas', (g.moves[2].variations[0] ?? '').includes('2. f4') && g.moves.length === 10, `plies=${g.moves.length}`)
  check('E pertenece a 2...Nc6 (ply 4): la variante no desplaza', (g.moves[3].comment ?? '').includes('E:'))
  check('F pertenece a 3.Bb5 (ply 5)', (g.moves[4].comment ?? '').includes('F:'))
  check(
    '3...a6??: glifo "??" visible pero SIN clasificación (G es prosa neutra)',
    g.moves[5].sanGlyph === '??' && g.moves[5].classification === undefined,
    `glyph=${g.moves[5].sanGlyph} cls=${g.moves[5].classification}`
  )
  check('4.Ba4: la eval que precede (tras número) le pertenece', g.moves[6].evalText === '+0.8', g.moves[6].evalText)
  check(
    '4...b5??: glifo "??" E clasificación blunder (comentario H) coexisten',
    g.moves[7].sanGlyph === '??' && g.moves[7].classification === 'blunder',
    `glyph=${g.moves[7].sanGlyph} cls=${g.moves[7].classification}`
  )
  check('5.Bb3 y 5...Nf6 quedan sin anotaciones', g.moves[8].classification === undefined && g.moves[9].classification === undefined)
  check('el comentario general va a __gameComments, no a la jugada 1', (g.headers['__gameComments'] ?? '').includes('Comentario general') && !(g.moves[0].comment ?? '').includes('Comentario general'))
  check('ninguna clasificación se desplaza una posición', g.moves[7].classification === 'blunder' && g.moves[6].classification === undefined && g.moves[8].classification === undefined)
  check('sin errores', g.errors.length === 0, g.errors.join('; '))
}

console.log(`\n=======================================`)
console.log(`RESULTADO: ${passed} pasan, ${failed} fallan`)
console.log(`=======================================`)
process.exit(failed > 0 ? 1 : 0)
