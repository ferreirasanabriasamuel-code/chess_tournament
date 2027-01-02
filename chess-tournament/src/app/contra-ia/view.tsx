"use client";

import Link from "next/link";
import { useState } from "react";
import { Breadcrumbs, PageContainer } from "@/components/ui";

const LEVELS = [
  { name: "Debutante", group: "Inicial", note: "Para descubrir el juego y aprender las reglas." },
  { name: "Principiante", group: "Inicial", note: "Comienza a reconocer amenazas y capturas sencillas." },
  { name: "Novato", group: "Inicial", note: "Un rival básico que todavía comete descuidos frecuentes." },
  { name: "Fácil", group: "Básico", note: "Busca jugadas útiles, aunque deja oportunidades." },
  { name: "Medio", group: "Básico", note: "Defiende piezas y aprovecha errores evidentes." },
  { name: "Difícil", group: "Básico", note: "Encuentra tácticas sencillas y castiga imprecisiones." },
  { name: "Intermedio", group: "Club", note: "Calcula variantes cortas y juega con más coherencia." },
  { name: "Avanzado", group: "Club", note: "Un rival sólido que exige atención en cada fase." },
  { name: "Experto", group: "Club", note: "Mayor precisión táctica y comprensión posicional." },
  { name: "Candidato a maestro", group: "Élite", note: "Fuerza elevada, con errores cada vez menos frecuentes." },
  { name: "Maestro", group: "Élite", note: "Un rival muy fuerte y consistente." },
  { name: "Gran Maestro", group: "Élite", note: "Fuerza de motor muy alta, difícil de superar." },
  { name: "Stockfish", group: "Máximo", note: "Motor a máxima fuerza disponible, sin debilitamiento artificial." },
] as const;

const COLORS = [
  { id: "white", label: "Blancas", symbol: "♔", description: "Tú haces la primera jugada." },
  { id: "black", label: "Negras", symbol: "♚", description: "La IA comienza con blancas." },
  { id: "random", label: "Aleatorio", symbol: "⚄", description: "El sistema sortea los colores." },
] as const;

export function ContraIaView() {
  const [selected, setSelected] = useState("Medio");
  const [color, setColor] = useState<(typeof COLORS)[number]["id"]>("white");
  const level = LEVELS.find((item) => item.name === selected) ?? LEVELS[4];
  const selectedColor = COLORS.find((item) => item.id === color) ?? COLORS[0];

  return (
    <PageContainer>
      <Breadcrumbs items={[{ label: "Inicio", href: "/" }, { label: "Jugar contra la IA" }]} />
      <div className="mx-auto max-w-4xl">
        <header className="mb-6 rounded-2xl border border-line bg-bg2 px-5 py-6 sm:px-7">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-white/[0.06] text-tx1">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 8V4H8" /><rect x="4" y="8" width="16" height="12" rx="3" /><path d="M9 13h.01M15 13h.01M9 17h6M2 13v2M22 13v2" />
              </svg>
            </span>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[.16em] text-tx3">Modo práctica</p>
              <h1 className="text-2xl font-extrabold text-tx1 sm:text-3xl">Jugar contra la IA</h1>
            </div>
          </div>
          <p className="mt-4 max-w-2xl text-sm leading-6 text-tx2">Elige un rival a tu medida. Sin reloj, sin presión y con 13 niveles de fuerza progresiva.</p>
        </header>

        <section className="mb-6">
          <h2 className="text-base font-bold text-tx1">Elige tu color</h2>
          <p className="mt-1 text-xs text-tx3">Puedes jugar con cualquiera de los dos colores o dejar que se decida al azar.</p>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
            {COLORS.map((item) => {
              const active = color === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setColor(item.id)}
                  aria-pressed={active}
                  className={`flex min-h-[88px] items-center gap-3 rounded-xl border px-4 py-3 text-left transition-all ${active ? "border-accent/65 bg-accentdim shadow-[0_0_0_1px_rgba(134,182,86,.12)]" : "border-line bg-bg2 hover:border-white/20 hover:bg-bg3"}`}
                >
                  <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-3xl ${active ? "bg-accent text-[#10130b]" : "bg-bg3 text-tx2"}`} aria-hidden="true">{item.symbol}</span>
                  <span className="min-w-0">
                    <span className={`block text-sm font-bold ${active ? "text-tx1" : "text-tx2"}`}>{item.label}</span>
                    <span className="mt-1 block text-[10.5px] leading-4 text-tx3">{item.description}</span>
                  </span>
                  {active ? <span className="ml-auto text-accenthi" aria-hidden="true">✓</span> : null}
                </button>
              );
            })}
          </div>
        </section>

        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-tx1">Selecciona la dificultad</h2>
            <p className="mt-1 text-xs text-tx3">Cada nivel tendrá una fuerza de juego calibrada y comprobable.</p>
          </div>
          <span className="text-xs font-semibold text-tx3">13 niveles</span>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {LEVELS.map((item, index) => {
            const active = selected === item.name;
            return (
              <button
                key={item.name}
                type="button"
                onClick={() => setSelected(item.name)}
                aria-pressed={active}
                className={`flex min-h-[76px] items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition-all ${active ? "border-accent/65 bg-accentdim shadow-[0_0_0_1px_rgba(134,182,86,.12)]" : "border-line bg-bg2 hover:border-white/20 hover:bg-bg3"}`}
              >
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-bold ${active ? "bg-accent text-[#10130b]" : "bg-bg3 text-tx3"}`}>{String(index + 1).padStart(2, "0")}</span>
                <span className="min-w-0 flex-1">
                  <span className={`block text-[13px] font-bold ${active ? "text-tx1" : "text-tx2"}`}>{item.name}</span>
                  <span className="mt-0.5 block text-[10.5px] text-tx3">{item.group}</span>
                </span>
                {active ? <span className="text-accenthi" aria-hidden="true">✓</span> : null}
              </button>
            );
          })}
        </div>

        <section className="ct-ai-entry mt-5 rounded-2xl border p-4 sm:p-5">
          <p className="text-[10px] font-bold uppercase tracking-[.15em] text-[#aeb5ba]">Configuración seleccionada</p>
          <div className="mt-1 flex flex-wrap items-center gap-x-5 gap-y-1">
            <h2 className="text-lg font-bold text-[#f0f1f2]">{level.name}</h2>
            <span className="text-xs text-[#c0c5c9]">Color: {selectedColor.label}</span>
          </div>
          <p className="mt-1 text-xs leading-5 text-[#c0c5c9]">{level.note}</p>
          <div className="mt-4 flex flex-wrap items-center gap-2 text-[11px] text-[#b9bdc1]">
            <span className="rounded-full border border-white/10 px-2.5 py-1">Sin reloj</span>
            <span className="rounded-full border border-white/10 px-2.5 py-1">Partida de práctica</span>
            <span className="rounded-full border border-white/10 px-2.5 py-1">PGN exportable</span>
          </div>
        </section>

        <div className="mt-4 rounded-xl border border-line bg-bg2 px-4 py-3">
          <p className="text-[12px] font-semibold text-tx1">Preparación del modo de juego</p>
          <p className="mt-1 text-[12px] leading-5 text-tx3">La selección de dificultad y color ya está definida. La siguiente integración conectará el tablero interactivo con Stockfish en el navegador y habilitará las partidas, la exportación PGN y el envío voluntario al archivo de Partidas.</p>
        </div>
        <Link href="/" className="mt-5 inline-flex text-[12px] font-semibold text-tx3 transition-colors hover:text-accenthi">← Volver al inicio</Link>
      </div>
    </PageContainer>
  );
}
