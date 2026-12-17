// Prueba rápida: parsea el PGN oficial TokaiTeio16 vs samuk_xx y muestra
// encabezados, número de jugadas, resultado y posibles errores.
import { parsePgn } from '../src/lib/pgn/parser'

const PGN = `[Event "TokaiTeio16 vs. samuk_xx"]
[Site "Chess.com"]
[Date "2026-12-15"]
[White "TokaiTeio16"]
[Black "samuk_xx"]
[Result "1-0"]
[WhiteElo "1527"]
[BlackElo "583"]
[TimeControl "900"]
[Termination "Victoria de TokaiTeio16 por tiempo"]

1. e4 d6 2. c4 Nf6 3. Nc3 c6 4. d4 Qa5 5. Bd3 e5 6. d5 Be7 7. Nf3 Bg4 8. h3 Bh5
9. O-O O-O 10. Be2 Nbd7 11. Bd2 Qc7 12. Nxe5 Bxe2 13. Qxe2 Nxe5 14. f4 Ned7 15.
f5 Qb6+ 16. Be3 Nc5 17. Rab1 Qc7 18. Bxc5 dxc5 19. Rfd1 Qe5 20. dxc6 bxc6 21. g4
Qg3+ 22. Qg2 Qxg2+ 23. Kxg2 h6 24. Kf3 Rfd8 25. e5 Nd7 26. Kf4 Bg5+ 27. Kg3 Nxe5
28. b3 Rd3+ 29. Rxd3 Nxd3 30. h4 Bf6 31. Ne4 Be5+ 32. Kf3 Bc7 33. Ke3 Ne5 34.
Nxc5 Nxg4+ 35. Kf3 Ne5+ 36. Ke4 Ng4 37. Rg1 Nf2+ 38. Ke3 Bh2 39. Rg2 Nd1+ 40.
Kd2 Rd8+ 41. Ke2 Bd6 42. Nb7 Nc3+ 43. Kf3 Rd7 44. Rd2 Rxb7 45. Rxd6 Nxa2 46.
Rxc6 Rxb3+ 47. Kf4 Rc3 48. Ke5 Nb4 49. Rc8+ Kh7 50. Kd4 Rh3 51. Kc5 Nd3+ 52. Kb5
Rxh4 53. c5 Ne5 54. Ra8 Rh5 55. c6 Nxc6 56. Kxc6 Rxf5 57. Rxa7 h5 58. Kd6 f6 59.
Ra1 Rf2 60. Ke6 Re2+ 61. Kf7 Re5 62. Rh1 Kh6 63. Rg1 h4 64. Rxg7 h3 65. Rg1 Rh5
66. Kxf6 h2 67. Rh1 Rh4 68. Kf5 Kh5 69. Ke5 Rh3 70. Kf4 Kh4 71. Kf5 Kg3 72. Ke4
Kg2 73. Ra1 1-0`

const parsed = parsePgn(PGN)
console.log('partidas:', parsed.length)
const g = parsed[0]
console.log('headers:', JSON.stringify(g.headers, null, 2))
console.log('moves:', g.moves.length, '(plys)')
console.log('result:', g.result)
console.log('errors:', JSON.stringify(g.errors))
console.log('warnings:', JSON.stringify(g.warnings))
console.log('primeras 6:', g.moves.slice(0, 6).map((m) => `${m.moveNumber}${m.color === 'white' ? '.' : '...'} ${m.san}`).join(' '))
console.log('últimas 4:', g.moves.slice(-4).map((m) => `${m.moveNumber}${m.color === 'white' ? '.' : '...'} ${m.san}`).join(' '))
console.log('clasificadas:', g.moves.filter((m) => m.classification).length)
console.log('con eval:', g.moves.filter((m) => m.evalText).length)
console.log('última jugada FEN:', g.moves[g.moves.length - 1].fenAfter)
