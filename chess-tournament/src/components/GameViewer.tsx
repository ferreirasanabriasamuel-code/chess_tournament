"use client";

// ---------------------------------------------------------------------------
// Reproductor de partidas (componente cliente)
//
// - Tablero con animación por diff de piezas estilo Chesserly (ver
//   components/chess/Board.tsx): deslizamiento con duración por distancia,
//   elevación, rebote en capturas, morfología en promociones, aparición en
//   cascada al navegar y latido del rey en jaque.
// - Controles: inicio, anterior, reproducir/pausar, siguiente, final, girar.
// - Sonidos de síntesis Web Audio calibrados sobre Chesserly (ver
//   lib/chess-sounds.ts): avanzar suena la jugada concreta; retroceder o
//   saltar suena el golpe simple; jaque/mate se superponen al primario.
// - Teclado con ritmo controlado: 90 ms mínimos entre pasos y repetición
//   propia de 110 ms tras 200 ms de tecla mantenida (nada se acumula).
// - Historial clicable con puntos de clasificación y auto-scroll interno
//   (solo dentro del historial; la página nunca se desplaza sola).
// - Panel de jugada actual: clasificación, evaluación y comentario (del PGN).
// - Barra de evaluación cuando la partida tiene evaluaciones.
// - Enlace profundo: /partidas/[id]?ply=N navega hasta esa media-jugada.
// - Teclado: ← → Inicio Fin.
// ---------------------------------------------------------------------------

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Board } from "./chess/Board";
import { ClassificationBadge } from "./chess/ClassificationBadge";
import { ChessSoundEngine } from "@/lib/chess-sounds";
import {
  CLASSIFICATIONS,
  annotationGlyph,
  type ClassificationKey,
} from "@/lib/pgn/classifications";
import { cleanComment, evalToWhiteRatio, formatDate, resultLabel } from "@/lib/format";
import type { ParsedMove } from "@/lib/pgn/parser";

export interface ViewerGameInfo {
  id: number;
  white: string;
  black: string;
  whiteElo?: string | null;
  blackElo?: string | null;
  date?: string | null;
  event?: string | null;
  result: string;
  eco?: string | null;
  openingName?: string | null;
  tournamentName?: string | null;
  divisionName?: string | null;
  /** Control de tiempo ya formateado ("15 min") o null si el PGN no lo trae. */
  timeControl?: string | null;
  /** Texto del encabezado Termination del PGN (cómo terminó la partida). */
  termination?: string | null;
  /** --- Análisis automático con motor (opcional; solo si fue analizada) --- */
  analysisStatus?: string | null;
  analysisEngine?: string | null;
  analysisDepth?: number | null;
  analyzedAt?: string | null;
  accuracyWhite?: number | null;
  accuracyBlack?: number | null;
  analysisStats?: AnalysisStatsView | null;
}

/** Conteos por clasificación y jugador (JSON de Game.analysisStats). */
export interface AnalysisStatsView {
  white: Record<string, number>;
  black: Record<string, number>;
  positions: number;
  evaluated: number;
}

const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

function CtrlButton({
  onClick,
  disabled,
  label,
  children,
  accent = false,
}: {
  onClick: () => void;
  disabled?: boolean;
  label: string;
  children: React.ReactNode;
  accent?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={`inline-flex h-9 w-9 items-center justify-center rounded-lg transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
        accent
          ? "bg-accent text-[#10130B] hover:bg-accenthi"
          : "border border-linest bg-bg3 text-tx2 hover:border-accent hover:text-tx1"
      }`}
    >
      {children}
    </button>
  );
}

const stroke = {
  width: 17,
  height: 17,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.9,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

export function GameViewer({
  game,
  moves,
  initialFen,
  startPly = 0,
}: {
  game: ViewerGameInfo;
  moves: ParsedMove[];
  initialFen?: string | null;
  startPly?: number;
}) {
  const total = moves.length;
  const [ply, setPly] = useState(() => Math.max(0, Math.min(startPly, total)));
  const [flipped, setFlipped] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const engineRef = useRef<ChessSoundEngine | null>(null);
  const previousPlyRef = useRef(ply);
  const listRef = useRef<HTMLDivElement>(null);
  const activeBtnRef = useRef<HTMLButtonElement>(null);

  const current = ply > 0 ? moves[ply - 1] : null;
  // Símbolo de anotación de la jugada activa: glifo pegado al SAN ("Nf3!?")
  // o su equivalente NAG ($1–$6). Nunca se inventa: sin anotación no hay símbolo.
  const currentGlyph = current ? annotationGlyph(current) : undefined;
  const fen = current ? current.fenAfter : initialFen || START_FEN;
  const orientation: "white" | "black" = flipped ? "black" : "white";
  const hasEvals = useMemo(() => moves.some((m) => m.evalText), [moves]);

  const goTo = useCallback(
    (n: number) => {
      setPly(Math.max(0, Math.min(n, total)));
    },
    [total]
  );

  // Efectos de sonido del visor. Se generan con Web Audio (sin archivos externos).
  // La primera posición cargada no suena; solo las navegaciones posteriores.
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("chess-tournament-sounds");
      // Lectura post-hidratación a propósito: hacerlo en el inicializador de
      // estado provocaría un desajuste entre el HTML del servidor (sonido
      // activado) y el primer render del cliente (estado guardado).
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (saved === "off") setSoundEnabled(false);
    } catch {
      // El almacenamiento puede estar deshabilitado; el control sigue funcionando.
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem("chess-tournament-sounds", soundEnabled ? "on" : "off");
    } catch {
      // No impedir la reproducción si el navegador bloquea localStorage.
    }
  }, [soundEnabled]);

  // Efectos de sonido del visor (síntesis Web Audio estilo Chesserly; ver
  // src/lib/chess-sounds.ts). La primera posición cargada no suena; solo las
  // navegaciones posteriores. Como en Chesserly:
  //  - avanzar de una en una (botón, teclado, autoplay) → sonido específico
  //    de la jugada (captura/enroque/promoción + jaque/mate superpuestos);
  //  - retroceder o saltar (inicio/fin/clic en el historial) → golpe simple
  //    de movimiento.
  useEffect(() => {
    if (previousPlyRef.current === ply) return;
    const previous = previousPlyRef.current;
    previousPlyRef.current = ply;
    if (!soundEnabled || ply <= 0) return;

    const move = moves[ply - 1];
    if (!move) return;

    try {
      engineRef.current ??= new ChessSoundEngine();
      if (ply === previous + 1) {
        engineRef.current.playForMove({ san: move.san, isCheck: move.isCheck, isMate: move.isMate });
      } else {
        engineRef.current.playKind("move");
      }
    } catch {
      // Los efectos nunca deben interrumpir la navegación del tablero.
    }
  }, [ply, moves, soundEnabled]);

  // Autoplay: la detención al llegar al final se hace dentro del temporizador
  useEffect(() => {
    if (!playing) return;
    if (ply >= total) return;
    const t = setTimeout(() => {
      setPly((p) => (p < total ? p + 1 : p));
      if (ply + 1 >= total) setPlaying(false);
    }, 1400);
    return () => clearTimeout(t);
  }, [playing, ply, total]);

  // Teclado, con el control de ritmo de Chesserly: mínimo 90 ms entre pasos,
  // auto-repetición propia tras 200 ms de tecla mantenida y luego un paso cada
  // 110 ms. Los repetidos del sistema operativo se ignoran (usamos el nuestro,
  // predecible en todas las plataformas). Así la navegación rápida nunca
  // acumula sonidos ni animaciones descontroladas.
  useEffect(() => {
    const STEP_THROTTLE_MS = 90;
    const REPEAT_DELAY_MS = 200;
    const REPEAT_INTERVAL_MS = 110;

    let lastStep = 0;
    let holdTimer: ReturnType<typeof setTimeout> | null = null;
    let repeatTimer: ReturnType<typeof setInterval> | null = null;

    const stopRepeat = () => {
      if (holdTimer !== null) {
        clearTimeout(holdTimer);
        holdTimer = null;
      }
      if (repeatTimer !== null) {
        clearInterval(repeatTimer);
        repeatTimer = null;
      }
    };

    const step = (dir: -1 | 1) => {
      setPlaying(false);
      setPly((p) => {
        const next = Math.max(0, Math.min(total, p + dir));
        if (next === p) stopRepeat(); // límite alcanzado: se detiene la repetición
        return next;
      });
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        if (e.repeat) return; // ignorar el auto-repeat del SO
        const now = Date.now();
        if (now - lastStep < STEP_THROTTLE_MS) return;
        lastStep = now;
        const dir = e.key === "ArrowLeft" ? -1 : 1;
        step(dir);
        // Tecla mantenida: repetición propia (200 ms de espera + 110 ms/paso).
        stopRepeat();
        holdTimer = setTimeout(() => {
          repeatTimer = setInterval(() => {
            const t = Date.now();
            if (t - lastStep < STEP_THROTTLE_MS) return;
            lastStep = t;
            step(dir);
          }, REPEAT_INTERVAL_MS);
        }, REPEAT_DELAY_MS);
        return;
      }
      if (e.key === "Home") {
        stopRepeat();
        setPlaying(false);
        setPly(0);
      } else if (e.key === "End") {
        stopRepeat();
        setPlaying(false);
        setPly(total);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") stopRepeat();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      stopRepeat();
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [total]);

  // Auto-scroll del historial hacia la jugada activa. Solo se ajusta el
  // scrollTop del PROPIO contenedor del historial (cálculo manual con
  // getBoundingClientRect): scrollIntoView desplazaría también todos los
  // contenedores ancestros — incluida la página — llevando la vista hasta
  // la sección del historial y sacando el tablero de pantalla al navegar
  // por las jugadas. Aquí la página nunca se mueve; el desplazamiento
  // manual del usuario queda intacto.
  useEffect(() => {
    const list = listRef.current;
    const btn = activeBtnRef.current;
    if (!list || !btn) return;
    const listRect = list.getBoundingClientRect();
    const btnRect = btn.getBoundingClientRect();
    const pad = 4; // pequeño margen para que la jugada no quede pegada al borde
    if (btnRect.top - pad < listRect.top) {
      // La jugada activa quedó por encima del área visible del historial.
      list.scrollTop -= listRect.top - (btnRect.top - pad);
    } else if (btnRect.bottom + pad > listRect.bottom) {
      // La jugada activa quedó por debajo del área visible del historial.
      list.scrollTop += btnRect.bottom + pad - listRect.bottom;
    }
  }, [ply]);

  // Enlace profundo: conservar la ruta estática /partidas/ver?id=N y
  // actualizar únicamente ?ply=N. No usar /partidas/[id]: esa ruta dinámica
  // no existe en la exportación estática de GitHub Pages.
  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.set("id", String(game.id));
    if (ply > 0) url.searchParams.set("ply", String(ply));
    else url.searchParams.delete("ply");
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  }, [ply, game.id]);

  // Agrupar jugadas por número para el historial (con su símbolo de anotación:
  // glifo del SAN o NAG equivalente, para que nunca falte en la lista)
  const rows = useMemo(() => {
    const out: {
      number: number;
      white?: ParsedMove;
      black?: ParsedMove;
      whiteGlyph?: string;
      blackGlyph?: string;
    }[] = [];
    for (const m of moves) {
      let row = out[out.length - 1];
      if (m.color === "white") {
        row = { number: m.moveNumber, white: m, whiteGlyph: annotationGlyph(m) };
        out.push(row);
      } else {
        if (!row || row.number !== m.moveNumber) {
          row = { number: m.moveNumber, black: m, blackGlyph: annotationGlyph(m) };
          out.push(row);
        } else {
          row.black = m;
          row.blackGlyph = annotationGlyph(m);
        }
      }
    }
    return out;
  }, [moves]);

  const whiteRatio = current?.evalText
    ? evalToWhiteRatio(current.evalText)
    : hasEvals
      ? 0.5
      : null;

  const clsMeta = current?.classification ? CLASSIFICATIONS[current.classification as ClassificationKey] : null;

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
      {/* Columna izquierda: tablero + controles */}
      <div className="mx-auto w-full max-w-[560px] lg:max-w-none">
        {/* Jugadores */}
        <div className="mb-3 flex items-center justify-between gap-3 rounded-[10px] border border-line bg-bg2 px-4 py-2.5">
          <div className="min-w-0">
            <p className="truncate text-[13.5px] font-semibold text-tx1">
              {game.black}
              {game.blackElo ? <span className="ml-1.5 font-mono text-[12px] text-tx3">{game.blackElo}</span> : null}
            </p>
            <p className="text-[11.5px] text-tx3">Negras</p>
          </div>
          <span className="shrink-0 font-mono text-[13px] font-semibold text-tx2">{resultLabel(game.result).split(" · ")[0]}</span>
          <div className="min-w-0 text-right">
            <p className="truncate text-[13.5px] font-semibold text-tx1">
              {game.white}
              {game.whiteElo ? <span className="ml-1.5 font-mono text-[12px] text-tx3">{game.whiteElo}</span> : null}
            </p>
            <p className="text-[11.5px] text-tx3">Blancas</p>
          </div>
        </div>

        <div className="flex gap-2.5">
          <div className="relative min-w-0 flex-1">
            <Board
              fen={fen}
              lastMove={current ? { from: current.from, to: current.to } : null}
              checkSquare={current?.checkSquare ?? null}
              moveClassification={current?.classification ?? null}
              bestMove={
                current?.engine?.bestMoveUci &&
                !current.engine.isBestMatch &&
                /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(current.engine.bestMoveUci)
                  ? {
                      from: current.engine.bestMoveUci.slice(0, 2),
                      to: current.engine.bestMoveUci.slice(2, 4),
                    }
                  : null
              }
              orientation={orientation}
              initialSpawn
            />
          </div>
          {/* Barra de evaluación (también en móvil, estrecha) */}
          {whiteRatio !== null ? (
            <div
              className="relative w-3.5 shrink-0 sm:w-6"
              aria-label={current?.evalText ? `Barra de evaluación: ${current.evalText}` : "Barra de evaluación"}
            >
              <div className="absolute inset-0 overflow-hidden rounded-md border border-line bg-[#3B3833] sm:rounded-lg">
                <div
                  className="absolute inset-x-0 bottom-0 bg-[#E8E6E1] transition-[height] duration-300 ease-out"
                  style={{ height: `${whiteRatio * 100}%` }}
                />
              </div>
            </div>
          ) : null}
        </div>

        {/* Controles del reproductor */}
        <div className="mt-3 flex items-center justify-center gap-2 rounded-[10px] border border-line bg-bg2 px-3 py-2.5">
          <CtrlButton onClick={() => { setPlaying(false); goTo(0); }} disabled={ply === 0} label="Ir al inicio">
            <svg {...stroke}><path d="M18 5v14L8 12l10-7Z" fill="currentColor" stroke="none" /><path d="M6 5v14" /></svg>
          </CtrlButton>
          <CtrlButton onClick={() => { setPlaying(false); goTo(ply - 1); }} disabled={ply === 0} label="Jugada anterior">
            <svg {...stroke}><path d="m14 7-5 5 5 5" /></svg>
          </CtrlButton>
          <CtrlButton
            onClick={() => {
              if (ply >= total) goTo(0);
              setPlaying((v) => !v);
            }}
            label={playing ? "Pausar" : "Reproducir"}
            accent
          >
            {playing ? (
              <svg {...stroke}><path d="M8 5v14M16 5v14" /></svg>
            ) : (
              <svg {...stroke}><path d="M7 5v14l11-7L7 5Z" fill="currentColor" stroke="none" /></svg>
            )}
          </CtrlButton>
          <CtrlButton onClick={() => { setPlaying(false); goTo(ply + 1); }} disabled={ply >= total} label="Jugada siguiente">
            <svg {...stroke}><path d="m10 7 5 5-5 5" /></svg>
          </CtrlButton>
          <CtrlButton onClick={() => { setPlaying(false); goTo(total); }} disabled={ply >= total} label="Ir al final">
            <svg {...stroke}><path d="M6 5v14l10-7L6 5Z" fill="currentColor" stroke="none" /><path d="M18 5v14" /></svg>
          </CtrlButton>
          <span className="mx-1 h-6 w-px bg-line" aria-hidden="true" />
          <CtrlButton onClick={() => setFlipped((v) => !v)} label={flipped ? "Blancas abajo" : "Negras abajo"}>
            <svg {...stroke}><path d="M12 3v18M8 7l4-4 4 4M8 17l4 4 4-4" /></svg>
          </CtrlButton>
          <CtrlButton onClick={() => setSoundEnabled((v) => !v)} label={soundEnabled ? "Silenciar sonidos" : "Activar sonidos"}>
            {soundEnabled ? (
              <svg {...stroke}><path d="M11 5 6 9H3v6h3l5 4V5Z" /><path d="M15 9a5 5 0 0 1 0 6M18 6a9 9 0 0 1 0 12" /></svg>
            ) : (
              <svg {...stroke}><path d="M11 5 6 9H3v6h3l5 4V5Z" /><path d="m16 9 5 6m0-6-5 6" /></svg>
            )}
          </CtrlButton>
          <span className="ml-1 font-mono text-[12px] text-tx3" aria-live="polite">
            {ply}/{total}
          </span>
        </div>

        {/* Información de la partida */}
        <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 rounded-[10px] border border-line bg-bg2 px-4 py-3 text-[12.5px] sm:grid-cols-3">
          <p className="text-tx3">
            Fecha <span className="ml-1 text-tx2">{formatDate(game.date)}</span>
          </p>
          {game.event ? (
            <p className="truncate text-tx3">
              Evento <span className="ml-1 text-tx2">{game.event}</span>
            </p>
          ) : null}
          {game.eco || game.openingName ? (
            <p className="truncate text-tx3">
              Apertura{" "}
              <span className="ml-1 text-tx2">
                {game.openingName ?? "—"}
                {game.eco ? <span className="ml-1 font-mono text-tx3">{game.eco}</span> : null}
              </span>
            </p>
          ) : null}
          {game.timeControl ? (
            <p className="text-tx3">
              Control <span className="ml-1 text-tx2">{game.timeControl}</span>
            </p>
          ) : null}
          {game.termination ? (
            <p className="col-span-2 truncate text-tx3 sm:col-span-1" title={game.termination}>
              Final <span className="ml-1 text-tx2">{game.termination}</span>
            </p>
          ) : null}
          {game.divisionName ? (
            <p className="truncate text-tx3">
              Categoría <span className="ml-1 text-tx2">{game.divisionName}</span>
            </p>
          ) : null}
          {game.tournamentName ? (
            <p className="truncate text-tx3">
              Torneo <span className="ml-1 text-tx2">{game.tournamentName}</span>
            </p>
          ) : null}
        </div>
      </div>

      {/* Columna derecha: jugada actual + historial */}
      <div className="flex min-w-0 flex-col gap-3">
        {/* Jugada actual */}
        <div className="rounded-[10px] border border-line bg-bg2 p-4">
          <div className="flex items-center justify-between gap-3">
            <p className="font-mono text-[15px] font-semibold text-tx1">
              {current ? (
                <>
                  <span className="text-tx3">{current.moveNumber}{current.color === "white" ? "." : "…"}</span>{" "}
                  {current.san}
                  {currentGlyph ? <span className="text-tx2">{currentGlyph}</span> : null}
                </>
              ) : (
                "Posición inicial"
              )}
            </p>
            {clsMeta ? (
              <span
                className="inline-flex items-center gap-2"
                title={`${clsMeta.label} — ${clsMeta.description}`}
              >
                <ClassificationBadge classification={current!.classification as ClassificationKey} size="md" withTitle={false} />
                <span className="text-[12.5px] font-semibold" style={{ color: clsMeta.color }}>
                  {clsMeta.label}
                </span>
              </span>
            ) : current ? (
              <span className="text-[12.5px] text-tx3">Sin clasificar</span>
            ) : null}
          </div>
          {current?.evalText ? (
            <p className="mt-1.5 font-mono text-[13px] text-tx2">
              Evaluación: {current.evalText}
              {current.engine ? (
                <span className="ml-2 text-[11px] text-tx3">
                  (pérdida {current.engine.lossCp} cp)
                </span>
              ) : null}
            </p>
          ) : null}
          {current?.engine?.bestMoveSan && !current.engine.isBestMatch ? (
            <p className="mt-1 text-[12.5px] text-tx3">
              Mejor jugada del motor: <span className="font-mono font-semibold text-tx2">{current.engine.bestMoveSan}</span>
              {current.engine.secondBestLossCp != null && current.engine.secondBestLossCp >= 200 ? (
                <span className="ml-1.5">(la única que mantenía la posición)</span>
              ) : null}
            </p>
          ) : null}
          {current && cleanComment(current.comment) ? (
            <p className="mt-2 border-l-2 border-line pl-3 text-[13px] leading-5 text-tx2">{cleanComment(current.comment)}</p>
          ) : null}
          {current && current.variations.length > 0 ? (
            <details className="mt-2.5">
              <summary className="cursor-pointer text-[12px] font-medium text-tx3 hover:text-tx2">
                Variante ({current.variations.length})
              </summary>
              <pre className="mt-1.5 overflow-x-auto whitespace-pre-wrap rounded-lg bg-bginset p-2.5 font-mono text-[11.5px] leading-4 text-tx2">
                {current.variations.join("\n")}
              </pre>
            </details>
          ) : null}
          {!current ? (
            <p className="mt-2 text-[13px] text-tx3">Usa los controles o el teclado (← →) para navegar por la partida.</p>
          ) : null}
        </div>

        {/* Historial de jugadas */}
        <div className="overflow-hidden rounded-[10px] border border-line bg-bg2">
          <div className="border-b border-line px-4 py-2.5">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-tx2">Historial de jugadas</span>
          </div>
          <div ref={listRef} className="max-h-[420px] overflow-y-auto overscroll-contain p-1.5">
            {total === 0 ? (
              <p className="px-2.5 py-6 text-center text-[13px] text-tx3">Esta partida no tiene jugadas registradas.</p>
            ) : (
              <ol className="flex flex-col">
                {rows.map((row, ri) => (
                  <li key={ri} className="flex items-stretch gap-0.5 rounded-md px-1.5 hover:bg-white/[0.03]">
                    <span className="flex w-9 shrink-0 items-center justify-start py-1.5 font-mono text-[12px] text-tx3">
                      {row.number}.
                    </span>
                    {row.white ? (
                      <button
                        ref={ply === row.white.ply ? activeBtnRef : undefined}
                        type="button"
                        onClick={() => { setPlaying(false); goTo(row.white!.ply); }}
                        className={`flex min-w-0 flex-1 items-center gap-1.5 rounded-md px-2 py-1.5 text-left font-mono text-[13.5px] transition-colors ${
                          ply === row.white.ply
                            ? "bg-accentdim text-tx1 ring-1 ring-inset ring-accent/40"
                            : "text-tx2 hover:bg-white/[0.05] hover:text-tx1"
                        }`}
                      >
                        {row.white.classification ? (
                          <ClassificationBadge classification={row.white.classification} size="sm" />
                        ) : null}
                        <span className="truncate">{row.white.san}</span>
                        {row.whiteGlyph ? <span className="shrink-0 text-tx2">{row.whiteGlyph}</span> : null}
                        {row.white.evalText ? <span className="ml-auto shrink-0 text-[10.5px] text-tx3">{row.white.evalText}</span> : null}
                      </button>
                    ) : (
                      <span className="min-w-0 flex-1" />
                    )}
                    {row.black ? (
                      <button
                        ref={ply === row.black.ply ? activeBtnRef : undefined}
                        type="button"
                        onClick={() => { setPlaying(false); goTo(row.black!.ply); }}
                        className={`flex min-w-0 flex-1 items-center gap-1.5 rounded-md px-2 py-1.5 text-left font-mono text-[13.5px] transition-colors ${
                          ply === row.black.ply
                            ? "bg-accentdim text-tx1 ring-1 ring-inset ring-accent/40"
                            : "text-tx2 hover:bg-white/[0.05] hover:text-tx1"
                        }`}
                      >
                        {row.black.classification ? (
                          <ClassificationBadge classification={row.black.classification} size="sm" />
                        ) : null}
                        <span className="truncate">{row.black.san}</span>
                        {row.blackGlyph ? <span className="shrink-0 text-tx2">{row.blackGlyph}</span> : null}
                        {row.black.evalText ? <span className="ml-auto shrink-0 text-[10.5px] text-tx3">{row.black.evalText}</span> : null}
                      </button>
                    ) : null}
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>

        {/* Leyenda de clasificaciones presentes en la partida */}
        <MoveLegend moves={moves} />

        {/* Resumen de precisión (solo con análisis real terminado) */}
        <AccuracySummary game={game} />
      </div>
    </div>
  );
}

function MoveLegend({ moves }: { moves: ParsedMove[] }) {
  const present = useMemo(() => {
    const set = new Map<string, number>()
    for (const m of moves) {
      if (m.classification) set.set(m.classification, (set.get(m.classification) ?? 0) + 1)
    }
    return [...set.entries()].sort((a, b) => CLASSIFICATIONS[a[0] as ClassificationKey].order - CLASSIFICATIONS[b[0] as ClassificationKey].order)
  }, [moves])
  if (present.length === 0) return null
  return (
    <div className="rounded-[10px] border border-line bg-bg2 px-4 py-3">
      <span className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.06em] text-tx2">Clasificaciones en esta partida</span>
      <div className="flex flex-wrap gap-x-4 gap-y-1.5">
        {present.map(([key, count]) => {
          const meta = CLASSIFICATIONS[key as ClassificationKey]
          return (
            <span key={key} className="inline-flex items-center gap-1.5 text-[12px] text-tx2">
              <ClassificationBadge classification={key as ClassificationKey} size="sm" />
              {meta.label}
              <span className="font-mono text-[11px] text-tx3">{count}</span>
            </span>
          )
        })}
      </div>
    </div>
  )
}

/**
 * Resumen de calidad de la partida: precisión estimada de cada jugador
 * (fórmula documentada basada en la pérdida de ventaja/win% — no reproduce
 * el porcentaje exacto de Chess.com) y conteos por clasificación. Solo se
 * muestra si la partida fue analizada por el motor (estado analyzed o
 * incomplete) y hay estadísticas guardadas: nunca se inventan datos.
 */
function AccuracySummary({ game }: { game: ViewerGameInfo }) {
  const stats = game.analysisStats;
  const analyzed = game.analysisStatus === "analyzed" || game.analysisStatus === "incomplete";
  if (!analyzed || !stats) return null;

  const order: ClassificationKey[] = ["brilliant", "great", "best", "excellent", "good", "book", "inaccuracy", "mistake", "miss", "blunder"];
  const rows = order
    .map((key) => ({
      key,
      meta: CLASSIFICATIONS[key],
      white: stats.white?.[key] ?? 0,
      black: stats.black?.[key] ?? 0,
    }))
    .filter((r) => r.white > 0 || r.black > 0);
  if (rows.length === 0) return null;

  const acc = (v?: number | null) => (v == null ? "—" : `${v.toFixed(1)}%`);

  return (
    <div className="rounded-[10px] border border-line bg-bg2 px-4 py-3">
      <span className="mb-2.5 block text-[11px] font-semibold uppercase tracking-[0.06em] text-tx2">
        Precisión del análisis{game.analysisEngine ? ` · ${game.analysisEngine}` : ""}
        {game.analysisDepth ? ` · profundidad ${game.analysisDepth}` : ""}
      </span>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-lg border border-line bg-bginset px-3 py-2">
          <p className="text-[11px] text-tx3">{game.white}</p>
          <p className="font-mono text-[16px] font-bold text-tx1">{acc(game.accuracyWhite)}</p>
        </div>
        <div className="rounded-lg border border-line bg-bginset px-3 py-2">
          <p className="text-[11px] text-tx3">{game.black}</p>
          <p className="font-mono text-[16px] font-bold text-tx1">{acc(game.accuracyBlack)}</p>
        </div>
        <div className="col-span-2 rounded-lg border border-line bg-bginset px-3 py-2">
          <table className="w-full text-[11.5px]">
            <thead>
              <tr className="text-tx3">
                <th className="text-left font-medium">Jugadas</th>
                <th className="w-10 text-right font-medium">B</th>
                <th className="w-10 text-right font-medium">N</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.key}>
                  <td className="py-0.5">
                    <span className="inline-flex items-center gap-1.5">
                      <ClassificationBadge classification={r.key} size="sm" />
                      <span className="text-tx2">{r.meta.label}</span>
                    </span>
                  </td>
                  <td className="text-right font-mono text-tx2">{r.white}</td>
                  <td className="text-right font-mono text-tx2">{r.black}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <p className="mt-2 text-[11px] leading-4 text-tx3">
        Precisión estimada con la fórmula de win% basada en la pérdida de ventaja (estilo Lichess); no
        reproduce el porcentaje exacto de Chess.com. B = blancas · N = negras.
        {game.analysisStatus === "incomplete" ? " Análisis incompleto: los porcentajes cubren solo las jugadas evaluadas." : ""}
      </p>
    </div>
  );
}
