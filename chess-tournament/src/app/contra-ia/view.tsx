"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Chess, type Square } from "chess.js";
import { Breadcrumbs, PageContainer } from "@/components/ui";
import { Board } from "@/components/chess/Board";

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

const ENGINE_URL = "https://cdn.jsdelivr.net/npm/stockfish@19.0.2/bin/stockfish-19-lite-single.js";

export function ContraIaView() {
  const [selected, setSelected] = useState("Medio");
  const [color, setColor] = useState<ColorChoice>("white");
  const [active, setActive] = useState(false);
  const [fen, setFen] = useState(() => new Chess().fen());
  const [history, setHistory] = useState<string[]>([]);
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [promotion, setPromotion] = useState<{ from: Square; to: Square } | null>(null);
  const [playerColor, setPlayerColor] = useState<PlayerColor>("w");
  const [engineReady, setEngineReady] = useState(false);
  const [engineStatus, setEngineStatus] = useState("Motor sin iniciar");
  const [thinking, setThinking] = useState(false);
  const [error, setError] = useState("");
  const gameRef = useRef(new Chess());
  const workerRef = useRef<UciWorker | null>(null);
  const readyRef = useRef(false);
  const thinkingRef = useRef(false);
  const level = LEVELS.find((item) => item.name === selected) ?? LEVELS[4];
  const selectedColor = COLORS.find((item) => item.id === color) ?? COLORS[0];

  const legalTargets = useMemo(() => {
    if (!selectedSquare || !active || gameRef.current.turn() !== playerColor || thinking) return [];
    return gameRef.current.moves({ square: selectedSquare, verbose: true }).map((move) => move.to);
  }, [fen, selectedSquare, active, playerColor, thinking]);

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

  const sendPlayerMove = useCallback((from: Square, to: Square, promote = "q") => {
    try {
      const move = gameRef.current.move({ from, to, promotion: promote });
      if (!move) return;
      setFen(gameRef.current.fen());
      setHistory(gameRef.current.history());
      setSelectedSquare(null);
      setPromotion(null);
      setError("");
    } catch {
      setError("Ese movimiento no es válido.");
    }
  }, []);

  const startGame = useCallback(() => {
    const actualColor: PlayerColor = color === "random" ? (Math.random() < 0.5 ? "w" : "b") : color === "white" ? "w" : "b";
    gameRef.current = new Chess();
    setFen(gameRef.current.fen());
    setHistory([]);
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
        const worker = new Worker(ENGINE_URL) as UciWorker;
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
                  setFen(gameRef.current.fen());
                  setHistory(gameRef.current.history());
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
  }, [color]);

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
    if (!active || thinking || gameRef.current.isGameOver() || gameRef.current.turn() !== playerColor || promotion) return;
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

  const exportPgn = () => {
    const blob = new Blob([gameRef.current.pgn({ max width: 80 })], { type: "application/x-chess-pgn;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "sol-de-dama-partida-contra-ia.pgn";
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const gameOver = active && gameRef.current.isGameOver();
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
          <>
            <section className="mb-6">
              <h2 className="text-base font-bold text-tx1">Elige tu color</h2>
              <p className="mt-1 text-xs text-tx3">Puedes jugar con blancas, negras o dejar que el sistema sortee los colores.</p>
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                {COLORS.map((item) => {
                  const chosen = color === item.id;
                  return (
                    <button key={item.id} type="button" onClick={() => setColor(item.id)} aria-pressed={chosen} className={`flex min-h-[88px] items-center gap-3 rounded-xl border px-4 py-3 text-left transition-all ${chosen ? "border-accent/65 bg-accentdim" : "border-line bg-bg2 hover:border-white/20 hover:bg-bg3"}`}>
                      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-3xl ${chosen ? "bg-accent text-[#10130b]" : "bg-bg3 text-tx2"}`} aria-hidden="true">{item.symbol}</span>
                      <span><span className={`block text-sm font-bold ${chosen ? "text-tx1" : "text-tx2"}`}>{item.label}</span><span className="mt-1 block text-[10.5px] text-tx3">{item.description}</span></span>
                      {chosen ? <span className="ml-auto text-accenthi">✓</span> : null}
                    </button>
                  );
                })}
              </div>
            </section>

            <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
              <div><h2 className="text-base font-bold text-tx1">Selecciona la dificultad</h2><p className="mt-1 text-xs text-tx3">Cada nivel ajusta la habilidad y profundidad de búsqueda del motor.</p></div>
              <span className="text-xs font-semibold text-tx3">13 niveles</span>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {LEVELS.map((item, index) => {
                const chosen = selected === item.name;
                return <button key={item.name} type="button" onClick={() => setSelected(item.name)} aria-pressed={chosen} className={`flex min-h-[70px] items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition-all ${chosen ? "border-accent/65 bg-accentdim" : "border-line bg-bg2 hover:border-white/20 hover:bg-bg3"}`}>
                  <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-bold ${chosen ? "bg-accent text-[#10130b]" : "bg-bg3 text-tx3"}`}>{String(index + 1).padStart(2, "0")}</span>
                  <span className="min-w-0 flex-1"><span className={`block text-[13px] font-bold ${chosen ? "text-tx1" : "text-tx2"}`}>{item.name}</span><span className="mt-0.5 block text-[10.5px] text-tx3">{item.group}</span></span>
                  {chosen ? <span className="text-accenthi">✓</span> : null}
                </button>;
              })}
            </div>
            <section className="ct-ai-entry mt-5 rounded-2xl border p-4 sm:p-5">
              <p className="text-[10px] font-bold uppercase tracking-[.15em] text-[#aeb5ba]">Rival seleccionado</p>
              <h2 className="mt-1 text-lg font-bold text-[#f0f1f2]">{level.name}</h2>
              <p className="mt-1 text-xs leading-5 text-[#c0c5c9]">{level.note}</p>
              <div className="mt-4 flex flex-wrap gap-2 text-[11px] text-[#b9bdc1]"><span className="rounded-full border border-white/10 px-2.5 py-1">Sin reloj</span><span className="rounded-full border border-white/10 px-2.5 py-1">PGN exportable</span><span className="rounded-full border border-white/10 px-2.5 py-1">Motor en tu navegador</span></div>
            </section>
            <button type="button" onClick={startGame} className="mt-5 inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-accent px-5 py-3 text-sm font-extrabold text-[#10130b] transition hover:brightness-110 sm:w-auto">Comenzar partida</button>
            <p className="mt-3 text-xs text-tx3">El motor ligero se descarga al iniciar por primera vez (aprox. 1,8 MB).</p>
          </>
        ) : (
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
            <section className="min-w-0">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div><p className="text-xs text-tx3">Tu color: {playerName} · Rival: {level.name}</p><h2 className="text-lg font-bold text-tx1">{currentStatus}</h2></div>
                <span className="rounded-full border border-line px-3 py-1 text-[10px] text-tx3">SIN RELOJ</span>
              </div>
              <Board fen={fen} orientation={playerColor === "w" ? "white" : "black"} onSquareClick={onSquareClick} selectedSquare={selectedSquare} legalTargets={legalTargets} />
              {promotion ? <div className="mt-3 rounded-xl border border-line bg-bg2 p-3"><p className="mb-2 text-xs font-semibold text-tx1">Elige la pieza de promoción</p><div className="flex gap-2">{(["q","r","b","n"] as const).map((piece) => <button key={piece} type="button" onClick={() => sendPlayerMove(promotion.from,promotion.to,piece)} className="rounded-lg border border-line bg-bg3 px-4 py-2 text-sm font-bold text-tx1 hover:border-accent">{({q:"Dama",r:"Torre",b:"Alfil",n:"Caballo"})[piece]}</button>)}</div></div> : null}
              {error ? <p className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">{error}</p> : null}
            </section>
            <aside className="space-y-3">
              <div className="rounded-xl border border-line bg-bg2 p-4">
                <p className="text-[10px] font-bold uppercase tracking-wider text-tx3">Motor</p>
                <p className="mt-1 text-sm font-semibold text-tx1">{engineStatus}</p>
                <p className="mt-2 text-xs leading-5 text-tx3">{engineReady ? "Stockfish 19 Lite · WebAssembly · 1 hilo" : "Preparando el motor de ajedrez…"}</p>
              </div>
              <div className="rounded-xl border border-line bg-bg2 p-4">
                <div className="flex items-center justify-between"><p className="text-[10px] font-bold uppercase tracking-wider text-tx3">Movimientos</p><span className="text-xs text-tx3">{history.length}</span></div>
                <div className="mt-3 max-h-64 space-y-1 overflow-y-auto text-xs">
                  {history.length ? Array.from({ length: Math.ceil(history.length / 2) }, (_, i) => <div key={i} className="grid grid-cols-[28px_1fr_1fr] gap-2 rounded-md px-2 py-1 even:bg-bg3"><span className="text-tx3">{i + 1}.</span><span className="font-mono text-tx1">{history[i * 2]}</span><span className="font-mono text-tx2">{history[i * 2 + 1] ?? ""}</span></div>) : <p className="text-tx3">Aún no hay movimientos.</p>}
                </div>
              </div>
              {gameOver ? <div className="rounded-xl border border-accent/30 bg-accentdim p-4"><p className="text-sm font-bold text-tx1">Partida finalizada</p><p className="mt-1 text-xs text-tx2">{currentStatus}</p><button type="button" onClick={exportPgn} className="mt-3 w-full rounded-lg bg-accent px-3 py-2 text-xs font-bold text-[#10130b]">Exportar PGN</button><a href="https://chesserly.blitzo.workers.dev/" target="_blank" rel="noreferrer" className="mt-2 block rounded-lg border border-line px-3 py-2 text-center text-xs font-semibold text-tx1 hover:border-accent">Analiza tu partida en Chesserly ↗</a><button type="button" onClick={() => { setActive(false); setEngineStatus("Stockfish listo"); }} className="mt-2 w-full rounded-lg border border-line px-3 py-2 text-xs font-semibold text-tx2">Nueva partida</button></div> : <button type="button" onClick={() => { workerRef.current?.postMessage("stop"); setActive(false); setThinking(false); thinkingRef.current = false; }} className="w-full rounded-lg border border-line px-3 py-2 text-xs font-semibold text-tx2 hover:border-red-400/50">Abandonar partida</button>}
            </aside>
          </div>
        )}
        <Link href="/" className="mt-6 inline-flex text-[12px] font-semibold text-tx3 transition-colors hover:text-accenthi">← Volver al inicio</Link>
      </div>
    </PageContainer>
  );
}
