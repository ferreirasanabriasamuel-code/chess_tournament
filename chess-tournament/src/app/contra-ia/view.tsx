"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Chess, type Square } from "chess.js";
import { Breadcrumbs, PageContainer } from "@/components/ui";
import { Board } from "@/components/chess/Board";
import { ChessSoundEngine } from "@/lib/chess-sounds";
import { parsePgn } from "@/lib/pgn/parser";
import { buildImportPayload } from "@/lib/import-shared";
import { getSupabase } from "@/lib/supabase";

const LEVELS = [
  { name: "Debutante", group: "Inicial", note: "Para descubrir el juego y aprender las reglas.", skill: 0, depth: 1 },
  { name: "Principiante", group: "Inicial", note: "Comienza a reconocer amenazas y capturas sencillas.", skill: 0, depth: 2 },
  { name: "Novato", group: "Inicial", note: "Un rival básico que todavía comete descuidos frecuentes.", skill: 1, depth: 2 },
  { name: "Fácil", group: "Básico", note: "Busca jugadas útiles, aunque deja oportunidades.", skill: 2, depth: 3 },
  { name: "Medio", group: "Básico", note: "Defiende piezas y aprovecha errores evidentes.", skill: 4, depth: 4 },
  { name: "Difícil", group: "Básico", note: "Encuentra tácticas sencillas y castiga imprecisiones.", skill: 6, depth: 5 },
  { name: "Intermedio", group: "Club", note: "Calcula variantes cortas y juega con más coherencia.", skill: 8, depth: 6 },
  { name: "Avanzado", group: "Club", note: "Un rival sólido que exige atención en cada fase.", skill: 10, depth: 7 },
  { name: "Experto", group: "Club", note: "Mayor precisión táctica y comprensión posicional.", skill: 12, depth: 8 },
  { name: "Candidato a maestro", group: "Élite", note: "Fuerza elevada, con errores cada vez menos frecuentes.", skill: 14, depth: 9 },
  { name: "Maestro", group: "Élite", note: "Un rival muy fuerte y consistente.", skill: 16, depth: 10 },
  { name: "Gran Maestro", group: "Élite", note: "Fuerza de motor muy alta, difícil de superar.", skill: 18, depth: 12 },
  { name: "Stockfish", group: "Máximo", note: "Motor a máxima fuerza disponible en esta versión ligera.", skill: 20, depth: 15 },
] as const;

const COLORS = [
  { id: "white", label: "Blancas", symbol: "♔", description: "Tú haces la primera jugada." },
  { id: "black", label: "Negras", symbol: "♚", description: "La IA comienza con blancas." },
  { id: "random", label: "Aleatorio", symbol: "⚄", description: "El sistema sortea los colores." },
] as const;

type ColorChoice = (typeof COLORS)[number]["id"];
type PlayerColor = "w" | "b";
type UciWorker = Worker & { onmessage: ((event: MessageEvent<string>) => void) | null };

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export function ContraIaView() {
  const [selected, setSelected] = useState("Medio");
  const [color, setColor] = useState<ColorChoice>("white");
  const [active, setActive] = useState(false);
  const [fen, setFen] = useState(() => new Chess().fen());
  const [history, setHistory] = useState<string[]>([]);
  const [positionHistory, setPositionHistory] = useState<string[]>([new Chess().fen()]);
  const [viewPly, setViewPly] = useState(0);
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [promotion, setPromotion] = useState<{ from: Square; to: Square } | null>(null);
  const [playerColor, setPlayerColor] = useState<PlayerColor>("w");
  const [engineReady, setEngineReady] = useState(false);
  const [engineStatus, setEngineStatus] = useState("Motor sin iniciar");
  const [thinking, setThinking] = useState(false);
  const [error, setError] = useState("");
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [showPublishForm, setShowPublishForm] = useState(false);
  const [exportName, setExportName] = useState("");
  const [publishing, setPublishing] = useState(false);
  const [publishMessage, setPublishMessage] = useState("");
  const soundRef = useRef<ChessSoundEngine | null>(null);
  const gameRef = useRef(new Chess());
  const workerRef = useRef<UciWorker | null>(null);
  const readyRef = useRef(false);
  const thinkingRef = useRef(false);
  const level = LEVELS.find((item) => item.name === selected) ?? LEVELS[4];
  const selectedColor = COLORS.find((item) => item.id === color) ?? COLORS[0];

  const legalTargets = useMemo(() => {
    if (!selectedSquare || !active || viewPly !== history.length || gameRef.current.turn() !== playerColor || thinking) return [];
    return gameRef.current.moves({ square: selectedSquare, verbose: true }).map((move) => move.to);
  }, [fen, selectedSquare, active, playerColor, thinking, viewPly, history.length]);

  const currentStatus = useMemo(() => {
    const game = gameRef.current;
    if (game.isCheckmate()) return `Jaque mate. Ganan las ${game.turn() === "w" ? "negras" : "blancas"}.`;
    if (game.isStalemate()) return "Tablas por ahogado.";
    if (game.isThreefoldRepetition()) return "Tablas por triple repetición.";
    if (game.isInsufficientMaterial()) return "Tablas por material insuficiente.";
    if (game.isDraw()) return "Partida terminada en tablas.";
    if (!active) return "Configura tu partida y pulsa «Comenzar»";
    if (thinking) return "Stockfish está pensando…";
    return game.turn() === playerColor ? "Tu turno" : "Turno de la IA";
  }, [fen, active, thinking, playerColor]);

  const playMoveSound = useCallback((san: string, isCheck: boolean, isMate: boolean) => {
    if (!soundEnabled) return;
    try {
      soundRef.current ??= new ChessSoundEngine();
      soundRef.current.playForMove({ san, isCheck, isMate });
    } catch { /* El sonido nunca debe interrumpir la partida. */ }
  }, [soundEnabled]);

  const getCheckSquare = useCallback((position: string): Square | null => {
    const game = new Chess(position);
    if (!game.isCheck()) return null;
    const board = game.board();
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const piece = board[row][col];
        if (piece?.type === "k" && piece.color === game.turn()) {
          return ("abcdefgh"[col] + String(8 - row)) as Square;
        }
      }
    }
    return null;
  }, []);
  const sendPlayerMove = useCallback((from: Square, to: Square, promote = "q") => {
    try {
      const move = gameRef.current.move({ from, to, promotion: promote });
      if (!move) return;
      playMoveSound(move.san, gameRef.current.isCheck(), gameRef.current.isCheckmate());
      const nextFen = gameRef.current.fen();
      setFen(nextFen);
      setHistory(gameRef.current.history());
      setPositionHistory((items) => [...items, nextFen]);
      setViewPly(gameRef.current.history().length);
      setSelectedSquare(null);
      setPromotion(null);
      setError("");
    } catch {
      setError("Ese movimiento no es válido.");
    }
  }, [playMoveSound]);

  const startGame = useCallback(() => {
    if (soundEnabled) soundRef.current ??= new ChessSoundEngine();
    const actualColor: PlayerColor = color === "random" ? (Math.random() < 0.5 ? "w" : "b") : color === "white" ? "w" : "b";
    gameRef.current = new Chess();
    setFen(gameRef.current.fen());
    setHistory([]);
    setPositionHistory([gameRef.current.fen()]);
    setViewPly(0);
    setPlayerColor(actualColor);
    setSelectedSquare(null);
    setPromotion(null);
    setError("");
    setThinking(false);
    thinkingRef.current = false;
    setActive(true);
    setEngineStatus("Cargando Stockfish…");
    if (!workerRef.current) {
      try {
        const worker = new Worker(`${BASE_PATH}/stockfish-19-lite-single.js`) as UciWorker;
        workerRef.current = worker;
        worker.onmessage = (event) => {
          const line = String(event.data ?? "").trim();
          if (line === "uciok") {
            worker.postMessage("setoption name Threads value 1");
            worker.postMessage("isready");
          } else if (line === "readyok") {
            readyRef.current = true;
            setEngineReady(true);
            setEngineStatus("Stockfish listo");
          } else if (line.startsWith("bestmove ")) {
            const uci = line.split(/\s+/)[1];
            if (uci && uci !== "(none)") {
              try {
                const move = gameRef.current.move({
                  from: uci.slice(0, 2) as Square,
                  to: uci.slice(2, 4) as Square,
                  promotion: uci[4] ?? "q",
                });
                if (move) {
                  playMoveSound(move.san, gameRef.current.isCheck(), gameRef.current.isCheckmate());
                  const nextFen = gameRef.current.fen();
                  setFen(nextFen);
                  setHistory(gameRef.current.history());
                  setPositionHistory((items) => [...items, nextFen]);
                  setViewPly(gameRef.current.history().length);
                }
              } catch {
                setError("Stockfish devolvió un movimiento que no se pudo aplicar.");
              }
            }
            thinkingRef.current = false;
            setThinking(false);
            setEngineStatus("Stockfish listo");
          }
        };
        worker.onerror = () => {
          setError("No se pudo cargar Stockfish. Comprueba tu conexión e inténtalo de nuevo.");
          setEngineStatus("Error al cargar el motor");
          thinkingRef.current = false;
          setThinking(false);
        };
        worker.postMessage("uci");
      } catch {
        setError("Tu navegador no pudo iniciar el motor de ajedrez.");
        setEngineStatus("Motor no disponible");
      }
    } else if (readyRef.current) {
      setEngineReady(true);
      setEngineStatus("Stockfish listo");
    }
  }, [color, playMoveSound, soundEnabled]);

  useEffect(() => {
    if (!active || !engineReady || gameRef.current.isGameOver() || gameRef.current.turn() === playerColor || thinkingRef.current) return;
    const worker = workerRef.current;
    if (!worker) return;
    thinkingRef.current = true;
    setThinking(true);
    setEngineStatus(`Calculando · ${level.name}`);
    worker.postMessage(`setoption name Skill Level value ${level.skill}`);
    worker.postMessage(`position fen ${gameRef.current.fen()}`);
    worker.postMessage(`go depth ${level.depth}`);
  }, [active, engineReady, fen, playerColor, level]);

  useEffect(() => () => {
    workerRef.current?.terminate();
    workerRef.current = null;
    readyRef.current = false;
  }, []);

  const onSquareClick = (squareName: string) => {
    if (!active || viewPly !== history.length || thinking || gameRef.current.isGameOver() || gameRef.current.turn() !== playerColor || promotion) return;
    const square = squareName as Square;
    if (selectedSquare) {
      const candidate = gameRef.current.moves({ square: selectedSquare, verbose: true }).filter((move) => move.to === square);
      if (candidate.length) {
        if (candidate.some((move) => move.promotion)) {
          setPromotion({ from: selectedSquare, to: square });
          return;
        }
        sendPlayerMove(selectedSquare, square);
        return;
      }
    }
    const piece = gameRef.current.get(square);
    if (piece && piece.color === playerColor) setSelectedSquare(square);
    else setSelectedSquare(null);
  };

  const copyPgn = async () => {
    try {
      await navigator.clipboard.writeText(gameRef.current.pgn({ maxWidth: 80 }));
      setEngineStatus("PGN copiado al portapapeles");
    } catch {
      setError("No se pudo copiar automáticamente. Prueba exportar el PGN.");
    }
  };

  const publishGame = async () => {
    const cleanName = exportName.trim().replace(/\\s+/g, " ");
    if (cleanName.length < 2 || cleanName.length > 48 || publishing) return;
    setPublishing(true);
    setPublishMessage("");
    try {
      const white = playerColor === "w" ? cleanName : `Stockfish / ${level.name}`;
      const black = playerColor === "b" ? cleanName : `Stockfish / ${level.name}`;
      const date = new Date().toISOString().slice(0, 10).replace(/-/g, ".");
      gameRef.current.header(
        "Event", "Partida de práctica contra Stockfish",
        "Site", "Sol de Dama",
        "Date", date,
        "White", white,
        "Black", black
      );
      const rawPgn = gameRef.current.pgn({ maxWidth: 80 });
      const parsed = parsePgn(rawPgn)[0];
      if (!parsed || parsed.errors.length || !parsed.moves.length) {
        throw new Error("No se pudo preparar el registro de jugadas.");
      }
      const payload = await buildImportPayload({ parsed, rawPgn });
      const { data, error: rpcError } = await getSupabase().rpc("publish_practice_game", { p_game: payload.game });
      if (rpcError) throw rpcError;
      const gameId = Number(data);
      if (!Number.isSafeInteger(gameId) || gameId < 1) throw new Error("La partida se guardó, pero no se recibió su enlace.");
      window.location.href = `/partidas/ver?id=${gameId}`;
    } catch (err) {
      setPublishMessage(err instanceof Error ? err.message : "No se pudo publicar la partida. Inténtalo de nuevo.");
    } finally {
      setPublishing(false);
    }
  };

  const gameOver = active && gameRef.current.isGameOver();
  const displayedFen = positionHistory[Math.min(viewPly, positionHistory.length - 1)] ?? fen;
  const checkSquare = getCheckSquare(displayedFen);
  const playerName = playerColor === "w" ? "Blancas" : "Negras";

  return (
    <PageContainer>
      <Breadcrumbs items={[{ label: "Inicio", href: "/" }, { label: "Jugar contra la IA" }]} />
      <div className="mx-auto max-w-5xl">
        <header className="mb-6 rounded-2xl border border-line bg-bg2 px-5 py-6 sm:px-7">
          <p className="text-[10px] font-bold uppercase tracking-[.16em] text-tx3">Modo práctica</p>
          <h1 className="mt-1 text-2xl font-extrabold text-tx1 sm:text-3xl">Jugar contra la IA</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-tx2">Enfréntate a Stockfish sin reloj. Elige tu color y ajusta la fuerza del rival a tu nivel.</p>
        </header>

        {!active ? (
          <div className="mx-auto max-w-[680px]">
            <div className="mb-2 flex items-center justify-between gap-3 px-1">
              <div>
                <p className="text-xs font-semibold text-tx1">Partida de práctica</p>
                <p className="text-[11px] text-tx3">Contra Stockfish / Sin reloj</p>
              </div>
              <span className="rounded-full border border-line px-2.5 py-1 text-[10px] text-tx3">13 niveles</span>
            </div>
            <div className="overflow-hidden rounded-xl border border-line bg-bg2">
              <Board fen={fen} orientation={color === "black" ? "black" : "white"} />
            </div>
            <section className="mt-3 rounded-xl border border-line bg-bg2 p-3 sm:p-4">
              <div className="flex items-center justify-between gap-3">
                <label htmlFor="ai-level" className="text-xs font-bold text-tx2">Nivel de dificultad</label>
                <span className="text-[10px] text-tx3">Sin reloj</span>
              </div>
              <select id="ai-level" value={selected} onChange={(event) => setSelected(event.target.value)} className="mt-2 h-11 w-full rounded-lg border border-line bg-bg3 px-3 text-sm font-semibold text-tx1 outline-none focus:border-accent">
                {LEVELS.map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}
              </select>
              <div className="mt-3 flex items-center justify-between gap-3">
                <span className="text-xs font-bold text-tx2">Jugar con</span>
                <div className="grid grid-cols-3 items-center gap-2" role="group" aria-label="Elegir color">
                  {COLORS.map((item) => {
                    const chosen = color === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setColor(item.id)}
                        aria-label={item.label}
                        aria-pressed={chosen}
                        title={item.label}
                        className={`grid h-11 w-11 place-items-center rounded-xl border-2 transition-colors ${chosen ? "border-accent bg-accentdim shadow-[0_0_0_2px_rgba(134,182,86,.2)]" : "border-line bg-bg3 hover:border-white/35"}`}
                      >
                        <span aria-hidden="true" className="grid h-7 w-7 grid-cols-2 overflow-hidden rounded-[5px] border border-white/15">
                          <span className={item.id === "black" ? "col-span-2 bg-black" : item.id === "white" ? "col-span-2 bg-white" : "bg-white"} />
                          {item.id !== "white" ? <span className={item.id === "random" ? "bg-black" : "hidden"} /> : null}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
              <p className="mt-2 text-[11px] text-tx3">{level.note} · {selectedColor.description}</p>
              <button type="button" onClick={startGame} className="mt-4 inline-flex min-h-12 w-full items-center justify-center rounded-lg bg-accent px-5 py-3 text-sm font-extrabold text-[#10130b] transition hover:brightness-110">Jugar</button>
              {error ? <p className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">{error}</p> : null}
            </section>
          </div>
        ) : (
          <div className="mx-auto max-w-[760px]">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1">
              <div><p className="text-xs text-tx3">Tú: {playerName} / IA: {level.name}</p><h2 className="text-base font-bold text-tx1">{currentStatus}</h2></div>
              
            </div>
            <div className="overflow-hidden rounded-xl border border-line bg-bg2">
              <Board fen={displayedFen} orientation={playerColor === "w" ? "white" : "black"} onSquareClick={viewPly === history.length ? onSquareClick : undefined} selectedSquare={selectedSquare} legalTargets={legalTargets} checkSquare={checkSquare} initialSpawn />
            </div>
            {promotion ? <div className="mt-3 rounded-xl border border-line bg-bg2 p-3"><p className="mb-2 text-xs font-semibold text-tx1">Elige la pieza de promoción</p><div className="flex gap-2">{(["q","r","b","n"] as const).map((piece) => <button key={piece} type="button" onClick={() => sendPlayerMove(promotion.from,promotion.to,piece)} className="rounded-lg border border-line bg-bg3 px-4 py-2 text-sm font-bold text-tx1 hover:border-accent">{({q:"Dama",r:"Torre",b:"Alfil",n:"Caballo"})[piece]}</button>)}</div></div> : null}
            {error ? <p className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">{error}</p> : null}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-bg2 px-3 py-2.5">
              <div className="min-w-0"><p className="text-xs font-semibold text-tx1">Stockfish 19 Lite</p><p className="text-[10px] text-tx3">{engineStatus} / {history.length} movimientos</p></div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setViewPly((ply) => Math.max(0, ply - 1))} disabled={viewPly === 0} aria-label="Jugada anterior" className="rounded-lg border border-line px-3 py-2 text-xs font-semibold text-tx2 disabled:opacity-35">‹</button>
                <span className="min-w-[54px] text-center text-[10px] tabular-nums text-tx3">{viewPly} / {history.length}</span>
                <button type="button" onClick={() => setViewPly((ply) => Math.min(history.length, ply + 1))} disabled={viewPly >= history.length} aria-label="Jugada siguiente" className="rounded-lg border border-line px-3 py-2 text-xs font-semibold text-tx2 disabled:opacity-35">›</button>
                <button type="button" onClick={() => setSoundEnabled((value) => !value)} aria-pressed={soundEnabled} className="rounded-lg border border-line px-3 py-2 text-xs font-semibold text-tx2">{soundEnabled ? "Sonido activado" : "Sonido desactivado"}</button>
                {!gameOver ? <button type="button" onClick={() => { workerRef.current?.postMessage("stop"); setActive(false); setThinking(false); thinkingRef.current = false; }} className="rounded-lg border border-line px-3 py-2 text-xs font-semibold text-tx2 hover:border-red-400/50">Abandonar</button> : null}
              </div>
            </div>
            {gameOver ? (
              <div className="mt-3">
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={copyPgn} className="flex min-h-[76px] flex-col items-center justify-center rounded-xl border border-line bg-bg2 px-3 py-3 text-center transition hover:border-accent">
                  <span className="text-sm font-extrabold text-tx1">Copiar PGN</span>
                  <span className="mt-1 text-[10px] text-tx3">Copiar todas las jugadas</span>
                </button>
                <a href="https://chesserly.blitzo.workers.dev/" target="_blank" rel="noreferrer" className="flex min-h-[76px] flex-col items-center justify-center rounded-xl border border-line bg-bg2 px-3 py-3 text-center transition hover:border-accent">
                  <span className="text-sm font-extrabold text-tx1">Analizar en Chesserly</span>
                  <span className="mt-1 text-[10px] text-tx3">Abrir el analizador</span>
                </a>
              </div>
              <button
                type="button"
                onClick={() => { setShowPublishForm((open) => !open); setPublishMessage(""); }}
                className="mt-2 flex min-h-[58px] w-full items-center justify-center rounded-xl border border-accent/50 bg-accent/10 px-4 py-3 text-sm font-extrabold text-accenthi transition hover:border-accent hover:bg-accent/15"
              >
                Exportar partida en la web
              </button>
              {showPublishForm ? (
                <form
                  onSubmit={(event) => { event.preventDefault(); void publishGame(); }}
                  className="mt-2 rounded-xl border border-line bg-bg2 p-4"
                >
                  <label htmlFor="practice-player-name" className="mb-2 block text-xs font-bold text-tx2">Nombre del jugador</label>
                  <input
                    id="practice-player-name"
                    type="text"
                    autoComplete="nickname"
                    maxLength={48}
                    minLength={2}
                    required
                    value={exportName}
                    onChange={(event) => setExportName(event.target.value)}
                    placeholder="Escribe tu nombre"
                    className="h-11 w-full rounded-lg border border-line bg-bg3 px-3 text-sm text-tx1 outline-none focus:border-accent"
                  />
                  <p className="mt-2 text-[11px] text-tx3">La partida se publicará en Partidas con un enlace propio para compartir.</p>
                  {publishMessage ? <p role="alert" className="mt-2 text-xs text-red-300">{publishMessage}</p> : null}
                  <button type="submit" disabled={publishing || exportName.trim().length < 2} className="mt-3 min-h-11 w-full rounded-lg bg-accent px-4 py-2 text-sm font-extrabold text-[#10130b] disabled:cursor-not-allowed disabled:opacity-50">
                    {publishing ? "Publicando partida…" : "Confirmar y publicar"}
                  </button>
                </form>
              ) : null}
              </div>
            ) : null}
          </div>
        )}
        <Link href="/" className="mt-6 inline-flex min-h-10 items-center justify-center rounded-lg border border-line bg-bg2 px-4 py-2 text-xs font-semibold text-tx2 transition-colors hover:border-accent hover:text-accenthi">Volver al inicio</Link>
      </div>
    </PageContainer>
  );
}
