"use client";

// ---------------------------------------------------------------------------
// Gestión de enfrentamientos entre divisiones (1A vs 1B, 2A vs 2B, 3A vs 3B y
// 4A vs 4B): creación, edición, eliminación, resultado registrado manualmente
// y sugerencia automática a partir de la partida asociada. Escrituras
// directas a Supabase (RLS: solo administradores).
// ---------------------------------------------------------------------------

import Link from "next/link";
import { useState } from "react";
import { buttonClass } from "@/components/ui";
import { DeleteButton } from "@/components/AdminActions";
import { getSupabase, supabaseErrorMessage } from "@/lib/supabase";
import { parseOptionalDate, requiredText, capText } from "@/lib/validate";
import type { AdminDivision, AdminGameOption } from "./TournamentManager";

export interface AdminEncounter {
  id: number
  divisionACode: string
  divisionBCode: string
  date: string | null
  playerA: string
  playerB: string
  playerAColor: string
  result: string | null
  gameId: number | null
  notes: string | null
  isQualification: boolean
}

const inputCls =
  "h-[36px] w-full rounded-lg border border-linest bg-bg3 px-3 text-[13.5px] text-tx1 placeholder:text-tx3 focus:border-accent focus:outline-none"
const fieldLabel = "mb-1 block text-[11.5px] font-semibold uppercase tracking-[0.06em] text-tx2"

export function EncounterManager({
  divisions,
  encounters,
  games,
  pairings,
  reload,
  qualificationOnly = false,
}: {
  divisions: AdminDivision[]
  encounters: AdminEncounter[]
  games: AdminGameOption[]
  pairings: [string, string][]
  reload: () => void
  qualificationOnly?: boolean
}) {
  const [editingId, setEditingId] = useState<number | null>(null)
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const divisionIdByCode = new Map(divisions.map((d) => [d.code.toUpperCase(), d.id]))

  const emptyForm = () => ({
    pairing: `${pairings[0]?.[0] ?? ""}|${pairings[0]?.[1] ?? ""}`,
    date: "",
    playerA: "",
    playerB: "",
    playerAColor: "white",
    result: "",
    gameId: "",
    notes: "",
    isQualification: qualificationOnly,
  })
  const [form, setForm] = useState(emptyForm())

  function startCreate() {
    setEditingId(null)
    setCreating(true)
    setForm(emptyForm())
    setError(null)
  }

  function startEdit(e: AdminEncounter) {
    setCreating(false)
    setEditingId(e.id)
    setForm({
      pairing: `${e.divisionACode}|${e.divisionBCode}`,
      date: e.date ?? "",
      playerA: e.playerA,
      playerB: e.playerB,
      playerAColor: e.playerAColor,
      result: e.result ?? "",
      gameId: e.gameId ? String(e.gameId) : "",
      notes: e.notes ?? "",
      isQualification: e.isQualification,
    })
    setError(null)
  }

  // Sugerencia de resultado a partir de la partida seleccionada
  const selectedGame = games.find((g) => String(g.id) === String(form.gameId))
  const suggestion = selectedGame && selectedGame.result
    ? selectedGame.result === "1-0"
      ? form.playerAColor === "white" ? "A" : "B"
      : selectedGame.result === "0-1"
        ? form.playerAColor === "white" ? "B" : "A"
        : selectedGame.result === "1/2-1/2"
          ? "DRAW"
          : null
    : null

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const [codeA, codeB] = form.pairing.split("|")
      const playerA = requiredText(form.playerA, 80, "jugador de la división A")
      if (!playerA.ok) throw new Error(playerA.error)
      const playerB = requiredText(form.playerB, 80, "jugador de la división B")
      if (!playerB.ok) throw new Error(playerB.error)
      const date = parseOptionalDate(form.date)
      if (!date.ok) throw new Error(date.error)
      if (!form.result && !form.isQualification) throw new Error("Selecciona el resultado registrado.")
      if (form.isQualification && (!form.gameId || !selectedGame || (selectedGame.result !== "1-0" && selectedGame.result !== "0-1"))) {
        throw new Error("La partida decisiva debe estar asociada y tener un ganador en el PGN (1-0 o 0-1).")
      }
      let recordedResult = form.result
      if (form.isQualification) {
        const normalize = (value: string) => value.trim().toLocaleLowerCase()
        const whiteIsA = normalize(selectedGame!.white) === normalize(playerA.value)
        const blackIsB = normalize(selectedGame!.black) === normalize(playerB.value)
        const whiteIsB = normalize(selectedGame!.white) === normalize(playerB.value)
        const blackIsA = normalize(selectedGame!.black) === normalize(playerA.value)
        if (!(whiteIsA && blackIsB) && !(whiteIsB && blackIsA)) throw new Error("Los jugadores del PGN no coinciden con los dos representantes registrados en este enfrentamiento.")
        const whiteWon = selectedGame!.result === "1-0"
        const winnerIsA = whiteWon ? whiteIsA : blackIsA
        recordedResult = winnerIsA ? "A" : "B"
      }
      if (form.isQualification && recordedResult !== "A" && recordedResult !== "B") throw new Error("No se pudo determinar el ganador de la partida decisiva.")

      const baseRow = {
        date: date.date,
        sortDate: date.sortDate,
        playerA: playerA.value,
        playerB: playerB.value,
        playerAColor: form.playerAColor === "black" ? "black" : "white",
        result: recordedResult === "A" || recordedResult === "B" || recordedResult === "DRAW" ? recordedResult : null,
        isQualification: form.isQualification,
        notes: capText(form.notes, 500),
        gameId: form.gameId === "" ? null : Number(form.gameId),
        updatedAt: new Date().toISOString(),
      }

      const sb = getSupabase()
      if (form.isQualification) {
        const [codeA, codeB] = form.pairing.split("|")
        const divisionAId = divisionIdByCode.get(codeA.toUpperCase())
        const divisionBId = divisionIdByCode.get(codeB.toUpperCase())
        if (!divisionAId || !divisionBId) throw new Error("No se pudieron resolver las divisiones del pareo.")
        const { error: clearError } = await sb.from("Encounter").update({ isQualification: false }).eq("divisionAId", divisionAId).eq("divisionBId", divisionBId).eq("isQualification", true)
        if (clearError) throw clearError
      }
      if (editingId) {
        // El pareo no se edita (regla del sistema); el resto sí
        const { error: updateError } = await sb.from("Encounter").update(baseRow).eq("id", editingId)
        if (updateError) throw updateError
      } else {
        const divisionAId = divisionIdByCode.get(codeA.toUpperCase())
        const divisionBId = divisionIdByCode.get(codeB.toUpperCase())
        if (!divisionAId || !divisionBId) throw new Error("Alguna de las divisiones del pareo no existe.")
        const { error: insertError } = await sb
          .from("Encounter")
          .insert({ ...baseRow, divisionAId, divisionBId })
        if (insertError) throw insertError
      }
      await syncGranTournamentRepresentatives()
      setCreating(false)
      setEditingId(null)
      reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : supabaseErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function syncGranTournamentRepresentatives() {
    const sb = getSupabase()
    const { data: current, error: currentError } = await sb.from("GranTournament").select("*").eq("id", 1).maybeSingle()
    if (currentError) throw currentError
    if (!current) throw new Error("No existe la configuración del Gran Torneo.")
    const { data: qualifiers, error: qualifierError } = await sb.from("Encounter").select("divisionAId,divisionBId,playerA,playerB,result,isQualification").eq("isQualification", true)
    if (qualifierError) throw qualifierError
    const patch: Record<string, unknown> = { updatedAt: new Date().toISOString() }
    pairings.forEach(([codeA, codeB], index) => {
      const divisionAId = divisionIdByCode.get(codeA.toUpperCase())
      const divisionBId = divisionIdByCode.get(codeB.toUpperCase())
      const q = qualifiers?.find((item) => item.divisionAId === divisionAId && item.divisionBId === divisionBId)
      const player = q?.result === "A" ? q.playerA : q?.result === "B" ? q.playerB : null
      patch[`category${index + 1}DivisionId`] = player ? (q?.result === "A" ? divisionAId : divisionBId) : null
      patch[`category${index + 1}Player`] = player
    })
    const changed = [1, 2, 3, 4].some((n) => patch[`category${n}DivisionId`] !== current[`category${n}DivisionId`] || patch[`category${n}Player`] !== current[`category${n}Player`])
    if (changed) {
      const oldGameIds = [current.semi1GameId, current.semi2GameId, current.finalGameId].filter((id): id is number => id != null)
      if (oldGameIds.length) {
        const { error: unmarkError } = await sb.from("Game").update({ isGranTournament: false }).in("id", oldGameIds)
        if (unmarkError) throw unmarkError
      }
      patch.semi1GameId = null; patch.semi2GameId = null; patch.finalGameId = null
    }
    const { error: updateError } = await sb.from("GranTournament").update(patch).eq("id", 1)
    if (updateError) throw updateError
  }

  const showForm = creating || editingId !== null
  const short = (code: string) => code.replace(/^C/, "")

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <p className="text-[13px] text-tx2">
          {encounters.length} {qualificationOnly ? "partida decisiva" : "enfrentamiento"}{encounters.length === 1 ? "" : "s"} registrado{encounters.length === 1 ? "" : "s"}
        </p>
        {!showForm ? (
          <button type="button" className={buttonClass("primary")} onClick={startCreate}>
            {qualificationOnly ? "Registrar partida decisiva" : "Registrar enfrentamiento"}
          </button>
        ) : null}
      </div>

      {showForm ? (
        <form
          onSubmit={submit}
          className="rounded-[10px] border border-accent/30 bg-bg2 p-5"
          aria-label={editingId ? "Editar enfrentamiento" : "Registrar enfrentamiento"}
        >
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-tx1">
              {editingId ? (qualificationOnly ? "Editar partida decisiva" : "Editar enfrentamiento") : (qualificationOnly ? "Nueva partida decisiva" : "Nuevo enfrentamiento")}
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
            <div>
              <label className={fieldLabel}>Pareo *</label>
              <select
                required
                disabled={editingId !== null}
                value={form.pairing}
                onChange={(e) => setForm({ ...form, pairing: e.target.value })}
                className={`${inputCls} disabled:opacity-50`}
              >
                {pairings.map(([a, b]) => (
                  <option key={`${a}-${b}`} value={`${a}|${b}`}>
                    {short(a)} vs {short(b)}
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
              <label className={fieldLabel}>Jugador de la división {short(form.pairing.split("|")[0] ?? "")} *</label>
              <input
                required
                value={form.playerA}
                onChange={(e) => setForm({ ...form, playerA: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className={fieldLabel}>Jugador de la división {short(form.pairing.split("|")[1] ?? "")} *</label>
              <input
                required
                value={form.playerB}
                onChange={(e) => setForm({ ...form, playerB: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className={fieldLabel}>Color del jugador A</label>
              <select
                value={form.playerAColor}
                onChange={(e) => setForm({ ...form, playerAColor: e.target.value })}
                className={inputCls}
              >
                <option value="white">Blancas</option>
                <option value="black">Negras</option>
              </select>
            </div>
            <div>
              <label className={fieldLabel}>Resultado registrado *</label>
              <select
                required={!form.isQualification}
                value={form.result}
                onChange={(e) => setForm({ ...form, result: e.target.value })}
                className={inputCls}
              >
                <option value="">Selecciona…</option>
                <option value="A">Ganó {short(form.pairing.split("|")[0] ?? "")}</option>
                <option value="B">Ganó {short(form.pairing.split("|")[1] ?? "")}</option>
                <option value="DRAW">Empate</option>
              </select>
              {suggestion && form.result !== suggestion ? (
                <p className="mt-1.5 text-[12px] text-tx3">
                  Según la partida asociada, la sugerencia es:{" "}
                  <button
                    type="button"
                    className="font-medium text-accent hover:text-accenthi"
                    onClick={() => setForm({ ...form, result: suggestion })}
                  >
                    {suggestion === "A" ? `Ganó ${short(form.pairing.split("|")[0])}` : suggestion === "B" ? `Ganó ${short(form.pairing.split("|")[1])}` : "Empate"}
                  </button>
                </p>
              ) : null}
            </div>
            <div className="sm:col-span-2">
              <label className={fieldLabel}>Partida asociada</label>
              <select
                value={String(form.gameId)}
                onChange={(e) => setForm({ ...form, gameId: e.target.value })}
                className={inputCls}
              >
                <option value="">Sin partida</option>
                {games.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.label}
                  </option>
                ))}
              </select>
              <p className="mt-1.5 text-[12px] leading-4 text-tx3">
                Para clasificar, la partida debe tener un resultado decisivo en el PGN.
              </p>
            </div>
            {qualificationOnly ? (
              <div className="sm:col-span-2 rounded-lg border border-accent/25 bg-accent/5 p-3">
                <p className="text-[13px] font-medium text-tx1">Partida decisiva de clasificación al Gran Torneo</p>
                <p className="mt-1 text-[12px] leading-4 text-tx3">El PGN debe contener exactamente esos dos jugadores y un resultado decisivo. El ganador se calculará automáticamente y recibirá la corona plateada.</p>
              </div>
            ) : null}</div>

          {error ? (
            <p className="mt-3 rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-[13px] text-danger">
              {error}
            </p>
          ) : null}

          <div className="mt-4 flex gap-2">
            <button type="submit" disabled={busy} className={buttonClass("primary")}>
              {busy ? "Guardando…" : editingId ? "Guardar cambios" : qualificationOnly ? "Registrar partida decisiva" : "Registrar enfrentamiento"}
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

      {qualificationOnly ? (
        <section className="rounded-[10px] border border-line bg-bg2 p-4">
          <h2 className="mb-3 text-[13px] font-semibold text-tx1">Enfrentamientos clasificatorios</h2>
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {pairings.map(([codeA, codeB]) => {
              const matchup = encounters.find((item) => item.divisionACode === codeA && item.divisionBCode === codeB);
              const winner = matchup?.result === "A" ? matchup.playerA : matchup?.result === "B" ? matchup.playerB : null;
              return (
                <li key={`${codeA}-${codeB}`} className="flex items-center justify-between gap-3 rounded-lg border border-line bg-bg3 px-3 py-2.5">
                  <span className="text-[13px] font-medium text-tx1">{short(codeA)} vs {short(codeB)}</span>
                  {winner ? (
                    <span className="text-right text-[12px] text-accenthi">Clasificado: {winner}</span>
                  ) : (
                    <span className="text-[12px] text-tx3">Pendiente</span>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {encounters.length === 0 && !showForm ? (
        <div className="rounded-[10px] border border-dashed border-line px-6 py-10 text-center">
          <p className="text-sm text-tx2">{qualificationOnly ? "Todavía no hay partidas decisivas registradas." : "No hay enfrentamientos registrados todavía."}</p>
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {encounters.map((e) => {
            const resultText =
              e.result === "A" ? `Ganó ${short(e.divisionACode)}` : e.result === "B" ? `Ganó ${short(e.divisionBCode)}` : e.result === "DRAW" ? "Empate" : "Pendiente"
            return (
              <li key={e.id} className="rounded-[10px] border border-line bg-bg2 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 text-[14px] font-medium text-tx1">
                      <span className="rounded border border-linest bg-bg3 px-1.5 py-0.5 font-mono text-[11px] text-tx2">
                        {short(e.divisionACode)}v{short(e.divisionBCode)}
                      </span>
                      {e.playerA} <span className="text-tx3">vs</span> {e.playerB}</p>
                    <p className="mt-1 text-[12.5px] text-tx3">
                      {e.date ? e.date.replace(/\./g, "-") : "Sin fecha"} · {resultText}
                      {e.playerAColor === "black" ? ` · ${e.playerA} con negras` : ""}
                      {e.gameId ? " · Con partida" : " · Sin partida"}
                      {e.isQualification ? " · Partida clasificatoria" : ""}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {e.gameId ? (
                      <Link href={`/partidas/ver?id=${e.gameId}`} className={buttonClass("ghost")}>
                        Partida
                      </Link>
                    ) : null}
                    <button type="button" className={buttonClass("secondary")} onClick={() => startEdit(e)}>
                      Editar
                    </button>
                    <DeleteButton
                      run={async () => {
                        const { error: deleteError } = await getSupabase().from("Encounter").delete().eq("id", e.id)
                        if (deleteError) throw deleteError
                        if (e.isQualification) await syncGranTournamentRepresentatives()
                      }}
                      confirmText={`¿Eliminar el enfrentamiento ${e.playerA} vs ${e.playerB}? La partida asociada se conservará.`}
                      onDeleted={reload}
                    />
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
