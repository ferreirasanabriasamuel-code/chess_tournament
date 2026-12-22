"use client";

// ---------------------------------------------------------------------------
// Gestión de torneos: creación, edición, eliminación y asociación de la
// partida final. Escrituras directas a Supabase con la sesión del
// administrador (RLS: solo administradores pueden escribir).
// ---------------------------------------------------------------------------

import Link from "next/link";
import { useState } from "react";
import { buttonClass } from "@/components/ui";
import { DeleteButton } from "@/components/AdminActions";
import { getSupabase, supabaseErrorMessage } from "@/lib/supabase";
import { parseOptionalDate, requiredText, capText } from "@/lib/validate";

export interface AdminDivision {
  id: number
  code: string
  name: string
  shortName: string
}

export interface AdminTournament {
  id: number
  name: string
  divisionId: number
  date: string | null
  location: string | null
  finalist1: string | null
  finalist2: string | null
  result: string | null
  champion: string | null
  notes: string | null
  finalGameId: number | null
  isDemo: boolean
  gameCount: number
}

export interface AdminGameOption {
  id: number
  label: string
  tournamentId: number | null
  result?: string | null
}

const inputCls =
  "h-[36px] w-full rounded-lg border border-linest bg-bg3 px-3 text-[13.5px] text-tx1 placeholder:text-tx3 focus:border-accent focus:outline-none"
const textareaCls =
  "min-h-[64px] w-full rounded-lg border border-linest bg-bg3 px-3 py-2 text-[13.5px] text-tx1 placeholder:text-tx3 focus:border-accent focus:outline-none"
const fieldLabel = "mb-1 block text-[11.5px] font-semibold uppercase tracking-[0.06em] text-tx2"

function emptyForm(divisionId: number) {
  return {
    name: "",
    divisionId,
    date: "",
    location: "",
    finalist1: "",
    finalist2: "",
    result: "",
    champion: "",
    notes: "",
    finalGameId: "" as string | number,
    isDemo: false,
  }
}

type FormState = ReturnType<typeof emptyForm>

/** Valida el formulario y construye la fila de Tournament (o el error). */
function buildRow(form: FormState): { ok: true; row: Record<string, unknown> } | { ok: false; error: string } {
  const name = requiredText(form.name, 120, "nombre del torneo")
  if (!name.ok) return { ok: false, error: name.error }
  if (!form.divisionId) return { ok: false, error: "Selecciona una división." }
  const date = parseOptionalDate(form.date)
  if (!date.ok) return { ok: false, error: date.error }
  return {
    ok: true,
    row: {
      name: name.value,
      divisionId: form.divisionId,
      date: date.date,
      sortDate: date.sortDate,
      location: capText(form.location, 120),
      finalist1: capText(form.finalist1, 80),
      finalist2: capText(form.finalist2, 80),
      result: capText(form.result, 40),
      champion: capText(form.champion, 80),
      notes: capText(form.notes, 500),
      isDemo: form.isDemo,
      // finalGameId solo se envía al editar (se elige entre las partidas del torneo)
      ...(form.finalGameId === "" ? { finalGameId: null } : { finalGameId: Number(form.finalGameId) }),
      updatedAt: new Date().toISOString(),
    },
  }
}

export function TournamentManager({
  divisions,
  tournaments,
  games,
  reload,
}: {
  divisions: AdminDivision[]
  tournaments: AdminTournament[]
  games: AdminGameOption[]
  reload: () => void
}) {
  const [editingId, setEditingId] = useState<number | null>(null)
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState<FormState>(emptyForm(divisions[0]?.id ?? 0))
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const divisionName = (id: number) => divisions.find((d) => d.id === id)?.shortName ?? "—"

  function startCreate() {
    setEditingId(null)
    setCreating(true)
    setForm(emptyForm(divisions[0]?.id ?? 0))
    setError(null)
  }

  function startEdit(t: AdminTournament) {
    setCreating(false)
    setEditingId(t.id)
    setForm({
      name: t.name,
      divisionId: t.divisionId,
      date: t.date ?? "",
      location: t.location ?? "",
      finalist1: t.finalist1 ?? "",
      finalist2: t.finalist2 ?? "",
      result: t.result ?? "",
      champion: t.champion ?? "",
      notes: t.notes ?? "",
      finalGameId: t.finalGameId ?? "",
      isDemo: t.isDemo,
    })
    setError(null)
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const v = buildRow(form)
      if (!v.ok) throw new Error(v.error)
      const sb = getSupabase()
      if (editingId) {
        const { error: updateError } = await sb.from("Tournament").update(v.row).eq("id", editingId)
        if (updateError) throw updateError
      } else {
        const row = { ...v.row }
        delete row.finalGameId // al crear no hay partidas del torneo todavía
        const { error: insertError } = await sb.from("Tournament").insert(row)
        if (insertError) throw insertError
      }
      setCreating(false)
      setEditingId(null)
      reload()
    } catch (err) {
      setError(supabaseErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const showForm = creating || editingId !== null
  // Partidas del torneo en edición (para elegir la final)
  const gameOptions = editingId ? games.filter((g) => g.tournamentId === editingId) : []

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <p className="text-[13px] text-tx2">
          {tournaments.length} torneo{tournaments.length === 1 ? "" : "s"} registrado{tournaments.length === 1 ? "" : "s"}
        </p>
        {!showForm ? (
          <button type="button" className={buttonClass("primary")} onClick={startCreate}>
            Crear torneo
          </button>
        ) : null}
      </div>

      {showForm ? (
        <form
          onSubmit={submit}
          className="rounded-[10px] border border-accent/30 bg-bg2 p-5"
          aria-label={editingId ? "Editar torneo" : "Crear torneo"}
        >
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-tx1">
              {editingId ? "Editar torneo" : "Nuevo torneo"}
            </h2>
            <button
              type="button"
              className="text-[12.5px] text-tx3 hover:text-tx1"
              onClick={() => {
                setCreating(false)
                setEditingId(null)
              }}
            >
              Cancelar
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className={fieldLabel}>Nombre del torneo *</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className={inputCls}
                placeholder="p. ej. Torneo Apertura 2025"
              />
            </div>
            <div>
              <label className={fieldLabel}>División *</label>
              <select
                required
                value={form.divisionId}
                onChange={(e) => setForm({ ...form, divisionId: parseInt(e.target.value, 10) })}
                className={inputCls}
              >
                {divisions.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={fieldLabel}>Fecha</label>
              <input
                type="date"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className={fieldLabel}>Finalista 1</label>
              <input
                value={form.finalist1}
                onChange={(e) => setForm({ ...form, finalist1: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className={fieldLabel}>Finalista 2</label>
              <input
                value={form.finalist2}
                onChange={(e) => setForm({ ...form, finalist2: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className={fieldLabel}>Campeón</label>
              <input
                value={form.champion}
                onChange={(e) => setForm({ ...form, champion: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className={fieldLabel}>Resultado de la final</label>
              <select
                value={form.result}
                onChange={(e) => setForm({ ...form, result: e.target.value })}
                className={inputCls}
              >
                <option value="">Sin especificar</option>
                <option value="1-0">1–0 (ganó el finalista 1)</option>
                <option value="0-1">0–1 (ganó el finalista 2)</option>
                <option value="1/2-1/2">½–½ (empate)</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className={fieldLabel}>Notas</label>
              <textarea
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className={textareaCls}
                placeholder="Información adicional del torneo (opcional)"
              />
            </div>
            {editingId ? (
              <div className="sm:col-span-2">
                <label className={fieldLabel}>Partida final asociada</label>
                <select
                  value={String(form.finalGameId)}
                  onChange={(e) => setForm({ ...form, finalGameId: e.target.value })}
                  className={inputCls}
                >
                  <option value="">Sin partida final</option>
                  {gameOptions.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.label}
                    </option>
                  ))}
                </select>
                {gameOptions.length === 0 ? (
                  <p className="mt-1.5 text-[12px] text-tx3">
                    Este torneo aún no tiene partidas. Importa el PGN desde «Partidas» y asígnalo a este torneo.
                  </p>
                ) : null}
              </div>
            ) : null}
            <label className="flex items-center gap-2.5 text-[13px] text-tx2 sm:col-span-2">
              <input
                type="checkbox"
                checked={form.isDemo}
                onChange={(e) => setForm({ ...form, isDemo: e.target.checked })}
                className="h-4 w-4 accent-[#86B656]"
              />
              Marcar como dato de demostración (se puede borrar todo de una vez)
            </label>
          </div>

          {error ? (
            <p className="mt-3 rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-[13px] text-danger">
              {error}
            </p>
          ) : null}

          <div className="mt-4 flex gap-2">
            <button type="submit" disabled={busy} className={buttonClass("primary")}>
              {busy ? "Guardando…" : editingId ? "Guardar cambios" : "Crear torneo"}
            </button>
            <button
              type="button"
              className={buttonClass("ghost")}
              onClick={() => {
                setCreating(false)
                setEditingId(null)
              }}
            >
              Cancelar
            </button>
          </div>
        </form>
      ) : null}

      {/* Listado */}
      {tournaments.length === 0 && !showForm ? (
        <div className="rounded-[10px] border border-dashed border-line px-6 py-10 text-center">
          <p className="text-sm text-tx2">No hay torneos registrados todavía.</p>
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {tournaments.map((t) => (
            <li key={t.id} className="rounded-[10px] border border-line bg-bg2 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 text-[14px] font-semibold text-tx1">
                    <span className="rounded border border-linest bg-bg3 px-1.5 py-0.5 font-mono text-[11px] text-tx2">
                      {divisionName(t.divisionId)}
                    </span>
                    <span className="truncate">{t.name}</span>
                    {t.isDemo ? (
                      <span className="rounded bg-amber/15 px-1.5 py-0.5 text-[10.5px] font-semibold uppercase text-amber">
                        Demo
                      </span>
                    ) : null}
                  </p>
                  <p className="mt-1 text-[12.5px] text-tx3">
                    {t.date ? t.date.replace(/\./g, "-") : "Sin fecha"} · {t.gameCount} partida
                    {t.gameCount === 1 ? "" : "s"}
                    {t.champion ? ` · Campeón: ${t.champion}` : ""}
                    {t.finalGameId ? " · Final asociada" : ""}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Link href={`/torneos/ver?id=${t.id}`} className={buttonClass("ghost")}>
                    Ver
                  </Link>
                  <button type="button" className={buttonClass("secondary")} onClick={() => startEdit(t)}>
                    Editar
                  </button>
                  <DeleteButton
                    run={async () => {
                      const { error: deleteError } = await getSupabase().from("Tournament").delete().eq("id", t.id)
                      if (deleteError) throw deleteError
                    }}
                    confirmText={`¿Eliminar el torneo "${t.name}"? Las partidas asociadas se conservarán (quedarán sin torneo).`}
                    onDeleted={reload}
                  />
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
