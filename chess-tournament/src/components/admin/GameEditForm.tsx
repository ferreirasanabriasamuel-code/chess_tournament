"use client";

// ---------------------------------------------------------------------------
// Edición de una partida: metadatos (nombres, fecha, ECO, apertura, contexto),
// sustitución del PGN (RPC replace_game_pgn, conservando las clasificaciones
// manuales que coincidan por ply+SAN) y corrección manual de clasificaciones
// por jugada (RPC set_move_classification). Todo con la sesión del
// administrador: la base revalida permisos (RLS) y datos.
// ---------------------------------------------------------------------------

import { useState } from "react";
import { buttonClass, Notice } from "@/components/ui";
import { ClassificationBadge } from "@/components/chess/ClassificationBadge";
import { CLASSIFICATIONS, CLASSIFICATION_KEYS, type ClassificationKey } from "@/lib/pgn/classifications";
import { getSupabase, supabaseErrorMessage } from "@/lib/supabase";
import { parseOptionalId, parseOptionalDate, requiredText, capText, MAX_PGN_CHARS } from "@/lib/validate";
import { parsePgn, type ParsedMove } from "@/lib/pgn/parser";
import { buildImportPayload, isImportable } from "@/lib/import-shared";
import { triggerAnalysisWorkflow } from "@/lib/analysis-trigger";
import type { AdminDivision } from "./TournamentManager";
import type { ImportTournamentOption } from "./ImportFlow";

export interface EditableMove {
  ply: number
  label: string // "12. Nf3" o "12… Nf6"
  san: string
  classification: string | null
  classificationSource?: string | null
  evalText?: string | null
  comment?: string | null
}

const inputCls =
  "h-[36px] w-full rounded-lg border border-linest bg-bg3 px-3 text-[13.5px] text-tx1 placeholder:text-tx3 focus:border-accent focus:outline-none"
const fieldLabel = "mb-1 block text-[11.5px] font-semibold uppercase tracking-[0.06em] text-tx2"
// Opciones derivadas de la fuente única de verdad (src/lib/pgn/classifications.ts)
const CLASSIFICATION_OPTIONS: Array<{ value: string; label: string }> = [
  { value: "", label: "Sin clasificar" },
  ...CLASSIFICATION_KEYS.map((key) => ({ value: key, label: CLASSIFICATIONS[key].label })),
]

export function GameEditForm({
  gameId,
  initial,
  divisions,
  tournaments,
  moves,
  pgnOriginal,
  reload,
}: {
  gameId: number
  initial: {
    white: string
    black: string
    date: string
    eco: string
    openingName: string
    divisionId: string
    tournamentId: string
  }
  divisions: AdminDivision[]
  tournaments: ImportTournamentOption[]
  moves: EditableMove[]
  pgnOriginal: string
  reload: () => void
}) {
  const [form, setForm] = useState(initial)
  const [metaBusy, setMetaBusy] = useState(false)
  const [metaMsg, setMetaMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null)

  const [newPgn, setNewPgn] = useState("")
  const [pgnBusy, setPgnBusy] = useState(false)
  const [pgnMsg, setPgnMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null)

  const [moveEdits, setMoveEdits] = useState<Record<number, string>>({})
  const [moveBusy, setMoveBusy] = useState(false)
  const [moveMsg, setMoveMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null)

  async function saveMeta(e: React.FormEvent) {
    e.preventDefault()
    setMetaBusy(true)
    setMetaMsg(null)
    try {
      const white = requiredText(form.white, 80, "nombre de blancas")
      if (!white.ok) throw new Error(white.error)
      const black = requiredText(form.black, 80, "nombre de negras")
      if (!black.ok) throw new Error(black.error)
      const date = parseOptionalDate(form.date)
      if (!date.ok) throw new Error(date.error)
      const divisionId = parseOptionalId(form.divisionId)
      if (Number.isNaN(divisionId)) throw new Error("Id de división no válido.")
      const tournamentId = parseOptionalId(form.tournamentId)
      if (Number.isNaN(tournamentId)) throw new Error("Id de torneo no válido.")

      const { error: updateError } = await getSupabase()
        .from("Game")
        .update({
          white: white.value,
          black: black.value,
          eco: capText(form.eco, 12)?.toUpperCase() ?? null,
          openingName: capText(form.openingName, 120),
          date: date.date,
          sortDate: date.sortDate,
          divisionId,
          tournamentId,
          updatedAt: new Date().toISOString(),
        })
        .eq("id", gameId)
      if (updateError) throw updateError
      setMetaMsg({ kind: "ok", text: "Metadatos guardados." })
      reload()
    } catch (e2) {
      setMetaMsg({ kind: "error", text: e2 instanceof Error ? e2.message : "Error." })
    } finally {
      setMetaBusy(false)
    }
  }

  async function replacePgn() {
    if (
      !window.confirm(
        "¿Sustituir el PGN de esta partida? Las jugadas y clasificaciones se recalcularán a partir del nuevo PGN (las correcciones manuales que coincidan por jugada se conservan)."
      )
    )
      return
    setPgnBusy(true)
    setPgnMsg(null)
    try {
      if (newPgn.length > MAX_PGN_CHARS) {
        throw new Error(`El PGN supera el tamaño máximo admitido (${Math.round(MAX_PGN_CHARS / 1024)} KB).`)
      }
      const parsedGames = parsePgn(newPgn)
      if (parsedGames.length === 0) throw new Error("El PGN no contiene ninguna partida.")
      if (parsedGames.length > 1) {
        throw new Error(
          `El PGN contiene ${parsedGames.length} partidas. Deja una sola partida (cada una se importa por separado).`
        )
      }
      const parsed = parsedGames[0]
      if (!isImportable(parsed)) {
        throw new Error(
          parsed.errors.length > 0
            ? `El PGN tiene errores y no se puede guardar: ${parsed.errors.join(" · ")}`
            : "El PGN no contiene movimientos válidos."
        )
      }

      // Conservar las clasificaciones registradas MANUALMENTE en la partida
      // actual: se reaplican si la media-jugada coincide (mismo ply y SAN).
      const manual = new Map<number, { classification: string; san: string }>()
      for (const m of moves) {
        if (m.classification && m.classificationSource === "manual") {
          manual.set(m.ply, { classification: m.classification, san: m.san })
        }
      }
      if (manual.size > 0) {
        for (const m of parsed.moves) {
          const keep = manual.get(m.ply)
          if (keep && keep.san === m.san) {
            m.classification = keep.classification as ParsedMove["classification"]
            m.classificationSource = "manual"
          }
        }
      }

      // Payload idéntico al del panel de importación (hash con Web Crypto).
      // Las clasificaciones manuales conservadas ya están en parsed.moves,
      // así que buildImportPayload las incluye en notableMoves.
      const payload = await buildImportPayload({ parsed, rawPgn: newPgn })

      const { data, error: rpcError } = await getSupabase().rpc("replace_game_pgn", {
        game_id: gameId,
        p: payload,
      })
      if (rpcError) throw rpcError
      const result = (data ?? {}) as { ok?: boolean; duplicate?: boolean; error?: string }
      if (result.ok === false) throw new Error(result.error ?? "No se pudo sustituir el PGN.")

      // El RPC dejó la partida pendiente y encoló un trabajo: disparar el
      // worker (si falla, el barrido periódico lo recoge).
      await triggerAnalysisWorkflow()
      setPgnMsg({ kind: "ok", text: "PGN sustituido: el worker volverá a analizar la partida." })
      setNewPgn("")
      reload()
    } catch (e2) {
      setPgnMsg({ kind: "error", text: e2 instanceof Error ? e2.message : "Error." })
    } finally {
      setPgnBusy(false)
    }
  }

  async function saveClassifications() {
    const entries = Object.entries(moveEdits)
    if (entries.length === 0) {
      setMoveMsg({ kind: "error", text: "No has cambiado ninguna clasificación." })
      return
    }
    setMoveBusy(true)
    setMoveMsg(null)
    try {
      const sb = getSupabase()
      for (const [ply, classification] of entries) {
        const { error: rpcError } = await sb.rpc("set_move_classification", {
          game_id: gameId,
          target_ply: parseInt(ply, 10),
          classification: classification === "" ? null : classification,
        })
        if (rpcError) throw rpcError
      }
      setMoveEdits({})
      setMoveMsg({ kind: "ok", text: `Clasificaciones actualizadas (${entries.length}).` })
      reload()
    } catch (e2) {
      setMoveMsg({ kind: "error", text: e2 instanceof Error ? supabaseErrorMessage(e2) : "Error." })
    } finally {
      setMoveBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Metadatos */}
      <form onSubmit={saveMeta} className="rounded-[10px] border border-line bg-bg2 p-5">
        <h2 className="mb-4 text-[15px] font-semibold text-tx1">Metadatos de la partida</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className={fieldLabel}>Blancas *</label>
            <input required value={form.white} onChange={(e) => setForm({ ...form, white: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className={fieldLabel}>Negras *</label>
            <input required value={form.black} onChange={(e) => setForm({ ...form, black: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className={fieldLabel}>Fecha</label>
            <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className={fieldLabel}>ECO</label>
            <input
              value={form.eco}
              onChange={(e) => setForm({ ...form, eco: e.target.value })}
              placeholder="p. ej. C60"
              className={`${inputCls} font-mono`}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={fieldLabel}>Nombre de la apertura</label>
            <input
              value={form.openingName}
              onChange={(e) => setForm({ ...form, openingName: e.target.value })}
              placeholder="p. ej. Apertura Española"
              className={inputCls}
            />
            <p className="mt-1.5 text-[12px] text-tx3">
              Si el PGN no incluía apertura, puedes completarla aquí; se usará en la sección Aperturas.
            </p>
          </div>
          <div>
            <label className={fieldLabel}>División</label>
            <select value={form.divisionId} onChange={(e) => setForm({ ...form, divisionId: e.target.value })} className={inputCls}>
              <option value="">Sin división</option>
              {divisions.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={fieldLabel}>Torneo</label>
            <select value={form.tournamentId} onChange={(e) => setForm({ ...form, tournamentId: e.target.value })} className={inputCls}>
              <option value="">Sin torneo</option>
              {tournaments.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        </div>
        {metaMsg ? (
          <div className="mt-3">
            <Notice kind={metaMsg.kind === "ok" ? "success" : "error"}>{metaMsg.text}</Notice>
          </div>
        ) : null}
        <button type="submit" disabled={metaBusy} className={`${buttonClass("primary")} mt-4`}>
          {metaBusy ? "Guardando…" : "Guardar metadatos"}
        </button>
      </form>

      {/* Clasificaciones por jugada */}
      <section className="rounded-[10px] border border-line bg-bg2 p-5">
        <h2 className="text-[15px] font-semibold text-tx1">Clasificaciones por jugada</h2>
        <p className="mt-1 mb-4 text-[13px] leading-5 text-tx2">
          El worker de Stockfish las asigna automáticamente tras el análisis. Si alguna necesita corrección
          (por ejemplo, un criterio distinto para tu comunidad), puedes ajustarla manualmente aquí.
        </p>
        {moves.length === 0 ? (
          <p className="text-[13px] text-tx3">Esta partida no tiene jugadas.</p>
        ) : (
          <>
            <div className="max-h-[380px] overflow-y-auto rounded-lg border border-line">
              <table className="w-full border-collapse text-[13px]">
                <thead className="sticky top-0 bg-bg3">
                  <tr>
                    <th className="px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-wide text-tx2">Jugada</th>
                    <th className="px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-wide text-tx2">Detectada</th>
                    <th className="px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-wide text-tx2">Corrección</th>
                  </tr>
                </thead>
                <tbody>
                  {moves.map((m) => {
                    const current = moveEdits[m.ply] !== undefined ? moveEdits[m.ply] : (m.classification ?? "")
                    const changed = moveEdits[m.ply] !== undefined && moveEdits[m.ply] !== (m.classification ?? "")
                    return (
                      <tr key={m.ply} className={changed ? "bg-accentdim" : undefined}>
                        <td className="border-t border-line px-3 py-1.5 font-mono text-tx1">{m.label}</td>
                        <td className="border-t border-line px-3 py-1.5">
                          <span className="flex items-center gap-1.5 text-tx2">
                            {m.classification ? (
                              <ClassificationBadge classification={m.classification as ClassificationKey} size="sm" />
                            ) : null}
                            {CLASSIFICATION_OPTIONS.find((o) => o.value === (m.classification ?? ""))?.label ?? "Sin clasificar"}
                            {m.classificationSource === "manual" ? (
                              <span className="ml-1 rounded bg-accentdim px-1 py-0.5 text-[10px] font-semibold uppercase text-accenthi">manual</span>
                            ) : null}
                            {m.evalText ? <span className="ml-2 font-mono text-[11.5px] text-tx3">{m.evalText}</span> : null}
                          </span>
                        </td>
                        <td className="border-t border-line px-3 py-1.5">
                          <select
                            value={current}
                            onChange={(e) => setMoveEdits((prev) => ({ ...prev, [m.ply]: e.target.value }))}
                            className="h-[30px] w-full max-w-[190px] rounded-md border border-linest bg-bg3 px-2 text-[12.5px] text-tx1 focus:border-accent focus:outline-none"
                          >
                            {CLASSIFICATION_OPTIONS.map((o) => (
                              <option key={o.value} value={o.value}>
                                {o.label}
                              </option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            {moveMsg ? (
              <div className="mt-3">
                <Notice kind={moveMsg.kind === "ok" ? "success" : "error"}>{moveMsg.text}</Notice>
              </div>
            ) : null}
            <button
              type="button"
              disabled={moveBusy || Object.keys(moveEdits).length === 0}
              className={`${buttonClass("secondary")} mt-4`}
              onClick={saveClassifications}
            >
              {moveBusy ? "Guardando…" : `Guardar clasificaciones (${Object.keys(moveEdits).length})`}
            </button>
          </>
        )}
      </section>

      {/* Sustituir PGN */}
      <section className="rounded-[10px] border border-line bg-bg2 p-5">
        <h2 className="text-[15px] font-semibold text-tx1">Sustituir PGN</h2>
        <p className="mt-1 mb-3 text-[13px] leading-5 text-tx2">
          Pega un nuevo PGN para reemplazar el actual (por ejemplo, con mejores anotaciones). El análisis
          se reinicia y el worker vuelve a ejecutarlo automáticamente. El PGN original se conserva hasta
          que confirmes el cambio.
        </p>
        <details className="mb-3">
          <summary className="cursor-pointer text-[12.5px] font-medium text-tx3 hover:text-tx2">
            Ver el PGN original almacenado
          </summary>
          <pre className="mt-2 max-h-[240px] overflow-auto whitespace-pre-wrap rounded-lg border border-line bg-bginset p-3 font-mono text-[11.5px] leading-4 text-tx2">
            {pgnOriginal}
          </pre>
        </details>
        <textarea
          value={newPgn}
          onChange={(e) => setNewPgn(e.target.value)}
          placeholder="[Event &#34;...&#34;]&#10;[White &#34;...&#34;]&#10;&#10;1. e4 e5 ..."
          className="h-[140px] w-full rounded-lg border border-linest bg-bginset p-3 font-mono text-[12px] leading-5 text-tx1 placeholder:text-tx3 focus:border-accent focus:outline-none"
        />
        {pgnMsg ? (
          <div className="mt-3">
            <Notice kind={pgnMsg.kind === "ok" ? "success" : "error"}>{pgnMsg.text}</Notice>
          </div>
        ) : null}
        <button
          type="button"
          disabled={pgnBusy || !newPgn.trim()}
          className={`${buttonClass("danger")} mt-3`}
          onClick={replacePgn}
        >
          {pgnBusy ? "Sustituyendo…" : "Sustituir PGN"}
        </button>
      </section>
    </div>
  )
}
