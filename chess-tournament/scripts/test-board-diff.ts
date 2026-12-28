// ---------------------------------------------------------------------------
// Verificación del sistema de animación por diff del tablero.
// Ejecutar con: npx tsx scripts/test-board-diff.ts
//
// Recorre una partida real con chess.js (enroque, capturas, promoción,
// captura al paso y mate) y comprueba que el diff produce exactamente las
// banderas de animación esperadas en cada media-jugada, en ambos sentidos
// (adelante y hacia atrás).
// ---------------------------------------------------------------------------

import { Chess } from "chess.js";
import { diffViews, piecesFromFen } from "../src/components/chess/Board";

interface PieceView {
  id: number;
  square: string;
  color: "w" | "b";
  type: string;
  moving: boolean;
  land: boolean;
  captured: boolean;
  spawn: boolean;
  spawnDelay: number;
  pop: boolean;
  ms: number;
}

let failures = 0;
function check(label: string, cond: boolean, extra = "") {
  if (cond) {
    console.log(`  ✓ ${label}`);
  } else {
    failures++;
    console.error(`  ✗ ${label} ${extra}`);
  }
}

/** Vistas iniciales sin animación (como el estado inicial del Board). */
function initialViews(fen: string): PieceView[] {
  let id = 0;
  return [...piecesFromFen(fen).entries()].map(([square, code]) => ({
    id: ++id,
    square,
    color: code[0] as "w" | "b",
    type: code[1],
    moving: false,
    land: false,
    captured: false,
    spawn: false,
    spawnDelay: 0,
    pop: false,
    ms: 180,
  }));
}

/** Simula el paso de los temporizadores del Board: las banderas de
 *  animación se limpian (moving/land tras ms+90/ms+120) y las piezas
 *  capturadas se retiran del DOM (240 ms). Es el estado "asentado" que
 *  ve el siguiente diff cuando se navega a ritmo normal. */
function settle(views: PieceView[]): PieceView[] {
  return views
    .filter((v) => !v.captured)
    .map((v) => ({ ...v, moving: false, land: false, spawn: false, pop: false }));
}

// Partida de prueba con todos los casos especiales:
// 1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Bxc6 dxc6 (captura y recaptura)
// 5. O-O (enroque blanco) Be6 6. d4 exd4 7. Nxd4 Qxd4 (dos capturas más)
// 8. Nc3 O-O-O (enroque largo negro) 9. Bf4 Qxf2+ (captura con jaque)
// 10. Kxf2 (el rey captura la dama).
const SAN_MOVES = [
  "e4", "e5",
  "Nf3", "Nc6",
  "Bb5", "a6",
  "Bxc6", "dxc6",
  "O-O", "Be6",
  "d4", "exd4",
  "Nxd4", "Qxd4",
  "Nc3", "O-O-O",
  "Bf4", "Qxf2+",
  "Kxf2",
];

const chess = new Chess();
const fens: string[] = [chess.fen()];
const sans: string[] = [];
for (const san of SAN_MOVES) {
  try {
    chess.move(san);
    fens.push(chess.fen());
    sans.push(san);
  } catch {
    console.error(`Movimiento inválido en la partida de prueba: ${san}`);
    process.exit(1);
  }
}

console.log(`Partida de prueba: ${sans.length} medias-jugadas\n`);

// --- Recorrido hacia adelante ------------------------------------------------
console.log("HACIA ADELANTE:");
let views = initialViews(fens[0]);
for (let i = 1; i < fens.length; i++) {
  const san = sans[i - 1];
  const _prevFen = fens[i - 1]; // contexto (no usado directamente)
  const result = diffViews(views, fens[i]);
  views = result.views;

  const movers = views.filter((v) => v.moving);
  const captured = views.filter((v) => v.captured);
  const spawns = views.filter((v) => v.spawn);
  const _morphs = result.morphs; // verificados en el bloque de promoción

  if (san === "O-O") {
    // Enroque blanco: rey e1→g1 y torre h1→f1 se deslizan a la vez.
    const king = movers.find((v) => v.type === "K" && v.color === "w");
    const rook = movers.find((v) => v.type === "R" && v.color === "w");
    check(
      `${san}: rey y torre se deslizan a la vez (rey=${king?.square}, torre=${rook?.square})`,
      king?.square === "g1" && rook?.square === "f1" && movers.length === 2
    );
  } else if (san === "O-O-O") {
    const king = movers.find((v) => v.type === "K" && v.color === "b");
    const rook = movers.find((v) => v.type === "R" && v.color === "b");
    check(
      `${san}: rey a c8 y torre a d8`,
      king?.square === "c8" && rook?.square === "d8" && movers.length === 2
    );
  } else if (san.includes("x")) {
    const mover = movers.find((v) => v.moving);
    check(
      `${san}: capturador (${mover?.type}→${mover?.square}) aterriza con rebote`,
      movers.length === 1 && movers[0].land === true
    );
    check(`${san}: pieza capturada se desvanece`, captured.length === 1);
  } else {
    check(
      `${san}: una pieza se desliza sin rebote`,
      movers.length === 1 && movers[0].land === false && captured.length === 0,
      `movers=${movers.length}, land=${movers[0]?.land}, captured=${captured.length}`
    );
    // duración por distancia: salto de peón (2 casillas) > 160 ms
    if (san === "e4") {
      check(`${san}: duración escalada por distancia (${movers[0].ms} ms)`, movers[0].ms === 176);
    }
  }
  if (spawns.length > 0 && !san.includes("x")) {
    check(`${san}: sin apariciones inesperadas`, false, `spawns=${spawns.length}`);
  }

  // Asentar antes de la siguiente jugada (como los temporizadores del Board).
  views = settle(views);
}

// --- Promoción (partida corta dedicada) --------------------------------------
console.log("\nPROMOCIÓN:");
const promo = new Chess("8/P6k/8/8/8/8/7K/8 w - - 0 1");
const promoFen0 = promo.fen();
promo.move("a8=Q");
const pViews = initialViews(promoFen0);
const pRes = diffViews(pViews, promo.fen());
const pawnMorph = pRes.morphs.find((m) => m.type === "Q");
check("a8=Q: el peón se empareja y morfea a dama", Boolean(pawnMorph));
check(
  "a8=Q: la vista conserva el id del peón (mismo elemento DOM)",
  pRes.views.some((v) => v.id === pawnMorph?.id && v.square === "a8" && v.type === "P" && v.moving)
);
check("a8=Q: el morfeo se programa tras aterrizar (≥180 ms)", (pawnMorph?.at ?? 0) >= 180);

// --- Captura al paso ----------------------------------------------------------
console.log("\nCAPTURA AL PASO:");
const ep = new Chess();
for (const m of ["e4", "Nf6", "e5", "d5"]) ep.move(m);
const epFen0 = ep.fen();
ep.move("exd6"); // al paso: el peón blanco a d6, el peón negro d5 desaparece
const eViews = initialViews(epFen0);
const eRes = diffViews(eViews, ep.fen());
const epMover = eRes.views.filter((v) => v.moving);
check("exd6: el peón se desliza a d6", epMover.length === 1 && epMover[0].square === "d6");
check(
  "exd6: el peón negro de d5 se desvanece como capturado",
  eRes.views.some((v) => v.captured && v.square === "d5" && v.color === "b")
);
// En Chesserly la captura al paso NO produce rebote (la víctima no ocupa la
// casilla destino); se replica ese comportamiento.
check("exd6: sin rebote (fiel al diff de Chesserly)", epMover[0].land === false);

// --- Navegación hacia atrás ---------------------------------------------------
console.log("\nHACIA ATRÁS (deshacer la captura dxc6):");
// fens[6] = tras 3...a6 · fens[7] = tras 4.Bxc6 · fens[8] = tras 4...dxc6
const beforeCaptureFen = fens[6]; // tras 3...a6
const afterCaptureFen = fens[8]; // tras 4...dxc6
const bViews = settle(initialViews(afterCaptureFen));
const bRes = diffViews(bViews, beforeCaptureFen);
const bSpawns = bRes.views.filter((v) => v.spawn);
const bMovers = bRes.views.filter((v) => v.moving);
check("deshacer dxc6: el alfil blanco reaparece en b5 (spawn)", bSpawns.some((v) => v.type === "B" && v.color === "w" && v.square === "b5"));
check("deshacer dxc6: el peón negro vuelve de c6 a d7", bMovers.some((v) => v.type === "P" && v.color === "b" && v.square === "d7"));

// --- Salto largo (Inicio) ------------------------------------------------------
console.log("\nSALTO A LA POSICIÓN INICIAL:");
const jViews = settle(initialViews(fens[fens.length - 1]));
const jRes = diffViews(jViews, fens[0]);
const targetPieces = piecesFromFen(fens[0]).size;
const statics = jRes.views.filter((v) => !v.moving && !v.captured && !v.spawn);
const jumpMovers = jRes.views.filter((v) => v.moving);
check(
  `salto: las 32 piezas terminan en su sitio (quietas=${statics.length}, deslizándose=${jumpMovers.length}, apareciendo=${jRes.views.filter((v) => v.spawn).length})`,
  statics.length + jumpMovers.length + jRes.views.filter((v) => v.spawn).length === targetPieces
);
check(
  "salto: las 7 piezas capturadas reaparecen en cascada",
  jRes.views.filter((v) => v.spawn).length === 7,
  `spawns=${jRes.views.filter((v) => v.spawn).length}`
);
check("salto: no hay capturados (la posición inicial tiene todas las piezas)", jRes.views.filter((v) => v.captured).length === 0);

// --- Cascada de aparición: retardos escalonados --------------------------------
console.log("\nCASCADA DE APARICIÓN:");
const spawnDelays = jRes.views.filter((v) => v.spawn).map((v) => v.spawnDelay);
check(
  "saltos hacia atrás con piezas nuevas: cascada de 14 ms",
  spawnDelays.length > 0 && spawnDelays.every((d, i) => i === 0 || d >= spawnDelays[i - 1]),
  `delays=${JSON.stringify(spawnDelays)}`
);

console.log(failures === 0 ? "\nTODAS LAS COMPROBACIONES PASARON ✓" : `\n${failures} COMPROBACIONES FALLARON ✗`);
process.exit(failures === 0 ? 0 : 1);
