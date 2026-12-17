"use client";

// Edición de una partida: metadatos (nombres, fecha, ECO, apertura, contexto),
// sustitución del PGN y corrección manual de clasificaciones por jugada.

import { useRouter } from "next/navigation";
import { useState } from "react";
import { buttonClass, Notice } from "@/components/ui";
import { ClassificationBadge } from "@/components/chess/ClassificationBadge";
import { CLASSIFICATIONS, CLASSIFICATION_KEYS, type ClassificationKey } from "@/lib/pgn/classifications";
import { api } from "@/components/AdminActions";
import type { AdminDivision } from "./TournamentManager";
import type { ImportTournamentOption } from "./ImportFlow";

export interface EditableMove {
  ply: number
  label: string // "12. Nf3" o "12… Nf6"
  classification: string | null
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
}) {
  const router = useRouter()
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
      await api(`/api/admin/games/${gameId}`, "PATCH", {
        white: form.white,
        black: form.black,
        date: form.date,
        eco: form.eco,
        openingName: form.openingName,
        divisionId: form.divisionId === "" ? null : form.divisionId,
        tournamentId: form.tournamentId === "" ? null : form.tournamentId,
      })
      setMetaMsg({ kind: "ok", text: "Metadatos guardados." })
      router.refresh()
    } catch (e2) {
      setMetaMsg({ kind: "error", text: e2 instanceof Error ? e2.message : "Error." })
    } finally {
      setMetaBusy(false)
    }
  }

  async function replacePgn() {
    if (!window.confirm("¿Sustituir el PGN de esta partida? Las jugadas y clasificaciones se recalcularán a partir del nuevo PGN.")) return
    setPgnBusy(true)
    setPgnMsg(null)
    try {
      await api(`/api/admin/games/${gameId}`, "PATCH", { action: "reparse", pgn: newPgn })
      setPgnMsg({ kind: "ok", text: "PGN sustituido y reprocesado." })
      setNewPgn("")
      router.refresh()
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
      for (const [ply, classification] of entries) {
        await api(`/api/admin/games/${gameId}`, "PATCH", {
          action: "classify",
          ply: parseInt(ply, 10),
          classification: classification === "" ? null : classification,
        })
      }
      setMoveEdits({})
      setMoveMsg({ kind: "ok", text: `Clasificaciones actualizadas (${entries.length}).` })
      router.refresh()
    } catch (e2) {
      setMoveMsg({ kind: "error", text: e2 instanceof Error ? e2.message : "Error." })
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
          Se detectan automáticamente desde el PGN. Si alguna no se pudo determinar, puedes corregirla
          manualmente aquí (por ejemplo, cuando el formato de anotación de la herramienta no es estándar).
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
          Pega un nuevo PGN para reemplazar el actual (por ejemplo, con mejores anotaciones). El PGN
          original actual se conserva hasta que confirmes el cambio.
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
