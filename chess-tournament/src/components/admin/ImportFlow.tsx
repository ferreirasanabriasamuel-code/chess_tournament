"use client";

// Flujo de importación de PGN (dos pasos):
//  1) Analizar: el servidor parsea el PGN y muestra un diagnóstico por
//     partida (encabezados detectados, avisos, clasificaciones, duplicados).
//  2) Confirmar: se elige la partida, el contexto (división/torneo/enfrentamiento)
//     y se almacena. Nunca se sobrescribe una partida existente en silencio.
//
// Entrada: archivo .pgn (o texto pegado). Los archivos con varias partidas
// se muestran una a una sin perder la separación.

import { useRouter } from "next/navigation";
import { useState } from "react";
import Link from "next/link";
import { buttonClass, Notice } from "@/components/ui";
import type { AdminDivision } from "./TournamentManager";

interface Diagnostics {
  index: number
  headers: Record<string, string>
  result: string
  plyCount: number
  errors: string[]
  warnings: string[]
  classifiedCount: number
  evalCount: number
  duplicate: { id: number; white: string; black: string } | null
  importable: boolean
}

export interface ImportTournamentOption {
  id: number
  name: string
  divisionId: number
}

export interface ImportEncounterOption {
  id: number
  label: string
}

const inputCls =
  "h-[36px] w-full rounded-lg border border-linest bg-bg3 px-3 text-[13.5px] text-tx1 placeholder:text-tx3 focus:border-accent focus:outline-none"
const fieldLabel = "mb-1 block text-[11.5px] font-semibold uppercase tracking-[0.06em] text-tx2"

export function ImportFlow({
  divisions,
  tournaments,
  encounters,
}: {
  divisions: AdminDivision[]
  tournaments: ImportTournamentOption[]
  encounters: ImportEncounterOption[]
}) {
  const router = useRouter()
  const [pgn, setPgn] = useState("")
  const [fileName, setFileName] = useState<string | null>(null)
  const [reports, setReports] = useState<Diagnostics[] | null>(null)
  const [selected, setSelected] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [imported, setImported] = useState<{ id: number; label: string } | null>(null)

  // Contexto de importación
  const [divisionId, setDivisionId] = useState("")
  const [tournamentId, setTournamentId] = useState("")
  const [encounterId, setEncounterId] = useState("")
  const [isFinal, setIsFinal] = useState(false)
  const [isDemo, setIsDemo] = useState(false)

  async function analyze() {
    setBusy(true)
    setError(null)
    setReports(null)
    setImported(null)
    try {
      const res = await fetch("/api/admin/games/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pgn, dryRun: true }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "No se pudo analizar el PGN.")
      setReports(data.games)
      setSelected(0)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error al analizar.")
    } finally {
      setBusy(false)
    }
  }

  async function confirmImport() {
    if (!reports) return
    setBusy(true)
    setError(null)
    try {
      const res = await fetch("/api/admin/games/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pgn,
          gameIndex: selected,
          divisionId: divisionId || null,
          tournamentId: tournamentId || null,
          encounterId: encounterId || null,
          isFinal,
          isDemo,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "No se pudo importar.")
      const r = reports[selected]
      setImported({ id: data.id, label: `${r.headers.White} vs ${r.headers.Black}` })
      // Marcar la partida como importada en el diagnóstico
      setReports((prev) =>
        prev ? prev.map((x, i) => (i === selected ? { ...x, duplicate: { id: data.id, white: x.headers.White ?? "", black: x.headers.Black ?? "" } } : x)) : prev
      )
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error al importar.")
    } finally {
      setBusy(false)
    }
  }

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setFileName(file.name)
    const reader = new FileReader()
    reader.onload = () => setPgn(String(reader.result ?? ""))
    reader.readAsText(file)
  }

  const report = reports?.[selected]
  const importable = report?.importable ?? false
  const alreadyStored = report?.duplicate ?? null

  return (
    <div className="flex flex-col gap-5">
      {/* Paso 1: entrada del PGN */}
      <section className="rounded-[10px] border border-line bg-bg2 p-5">
        <h2 className="text-[15px] font-semibold text-tx1">1 · Seleccionar PGN</h2>
        <p className="mt-1 text-[13px] leading-5 text-tx2">
          Sube un archivo <span className="font-mono">.pgn</span> analizado (p. ej. con Mouseslip u otra herramienta) o pega
          su contenido. Un archivo con varias partidas se puede importar jugada a jugada sin perder la separación.
        </p>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className={fieldLabel}>Archivo PGN</label>
            <input
              type="file"
              accept=".pgn,text/plain"
              onChange={onFile}
              className="block w-full cursor-pointer rounded-lg border border-linest bg-bg3 px-3 py-2 text-[13px] text-tx2 file:mr-3 file:rounded-md file:border-0 file:bg-bg0 file:px-2.5 file:py-1.5 file:text-[12.5px] file:font-medium file:text-tx1"
            />
            {fileName ? (
              <p className="mt-1.5 text-[12px] text-tx3">Cargado: {fileName}</p>
            ) : null}
          </div>
          <div>
            <label className={fieldLabel}>…o pégalo aquí</label>
            <textarea
              value={pgn}
              onChange={(e) => {
                setPgn(e.target.value)
                setFileName(null)
              }}
              placeholder={'[Event "..."]\n[White "..."]\n\n1. e4 e5 ...'}
              className="h-[120px] w-full rounded-lg border border-linest bg-bginset p-3 font-mono text-[12px] leading-5 text-tx1 placeholder:text-tx3 focus:border-accent focus:outline-none"
            />
          </div>
        </div>
        <div className="mt-4 flex items-center gap-3">
          <button type="button" disabled={busy || !pgn.trim()} className={buttonClass("primary")} onClick={analyze}>
            {busy && !reports ? "Analizando…" : "Analizar PGN"}
          </button>
          {reports ? (
            <span className="text-[12.5px] text-tx3">
              {reports.length} partida{reports.length === 1 ? "" : "s"} detectada{reports.length === 1 ? "" : "s"}
            </span>
          ) : null}
        </div>
      </section>

      {error ? <Notice kind="error">{error}</Notice> : null}

      {/* Paso 2: diagnóstico */}
      {reports && reports.length > 0 ? (
        <section className="rounded-[10px] border border-line bg-bg2 p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-[15px] font-semibold text-tx1">2 · Revisar la información detectada</h2>
            {reports.length > 1 ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  className={buttonClass("ghost")}
                  disabled={selected === 0}
                  onClick={() => setSelected((s) => s - 1)}
                >
                  ‹ Anterior
                </button>
                <span className="font-mono text-[12.5px] text-tx2">
                  {selected + 1}/{reports.length}
                </span>
                <button
                  type="button"
                  className={buttonClass("ghost")}
                  disabled={selected === reports.length - 1}
                  onClick={() => setSelected((s) => s + 1)}
                >
                  Siguiente ›
                </button>
              </div>
            ) : null}
          </div>

          {report ? (
            <>
              <dl className="grid grid-cols-1 gap-x-6 gap-y-2.5 rounded-lg border border-line bg-bg3/60 p-4 text-[13px] sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <dt className={fieldLabel}>Blancas</dt>
                  <dd className="text-tx1">{report.headers.White || "—"}</dd>
                </div>
                <div>
                  <dt className={fieldLabel}>Negras</dt>
                  <dd className="text-tx1">{report.headers.Black || "—"}</dd>
                </div>
                <div>
                  <dt className={fieldLabel}>Fecha</dt>
                  <dd className="font-mono text-tx2">{report.headers.Date || "—"}</dd>
                </div>
                <div>
                  <dt className={fieldLabel}>Resultado</dt>
                  <dd className="font-mono text-tx2">{report.result}</dd>
                </div>
                <div>
                  <dt className={fieldLabel}>Apertura (ECO)</dt>
                  <dd className="text-tx2">
                    {report.headers.Opening || "—"} {report.headers.ECO ? <span className="font-mono text-tx3">({report.headers.ECO})</span> : null}
                  </dd>
                </div>
                <div>
                  <dt className={fieldLabel}>Evento</dt>
                  <dd className="truncate text-tx2">{report.headers.Event || "—"}</dd>
                </div>
                <div>
                  <dt className={fieldLabel}>Media-jugadas</dt>
                  <dd className="font-mono text-tx2">{report.plyCount}</dd>
                </div>
                <div>
                  <dt className={fieldLabel}>Jugadas clasificadas</dt>
                  <dd className="font-mono text-tx2">{report.classifiedCount}</dd>
                </div>
                <div>
                  <dt className={fieldLabel}>Evaluaciones</dt>
                  <dd className="font-mono text-tx2">{report.evalCount}</dd>
                </div>
              </dl>

              {report.errors.length > 0 ? (
                <div className="mt-3">
                  <Notice kind="error">
                    Esta partida no se puede importar: {report.errors.join(" · ")}
                  </Notice>
                </div>
              ) : null}
              {alreadyStored ? (
                <div className="mt-3">
                  <Notice kind="warning">
                    Ya existe en la base de datos ({alreadyStored.white} vs {alreadyStored.black}).{" "}
                    <Link href={`/admin/partidas/${alreadyStored.id}`} className="underline hover:text-tx1">
                      Ver partida almacenada
                    </Link>
                    . El sistema no sobrescribe partidas existentes.
                  </Notice>
                </div>
              ) : null}
              {report.warnings.map((w, i) => (
                <div key={i} className="mt-2">
                  <Notice kind="warning">{w}</Notice>
                </div>
              ))}
              {report.classifiedCount === 0 && report.warnings.every((w) => !w.includes("clasificaciones")) ? (
                <div className="mt-2">
                  <Notice kind="info">
                    El PGN no incluye clasificaciones de jugadas: se importará correctamente y los movimientos
                    se mostrarán como «sin clasificar».
                  </Notice>
                </div>
              ) : null}
            </>
          ) : null}

          {/* Paso 3: contexto y confirmación */}
          <div className="mt-5 border-t border-line pt-5">
            <h3 className="text-[14px] font-semibold text-tx1">3 · Confirmar categoría y torneo</h3>
            <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className={fieldLabel}>División</label>
                <select value={divisionId} onChange={(e) => setDivisionId(e.target.value)} className={inputCls}>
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
                <select
                  value={tournamentId}
                  onChange={(e) => {
                    setTournamentId(e.target.value)
                    // Autocompletar la división según el torneo
                    const t = tournaments.find((x) => String(x.id) === e.target.value)
                    if (t) setDivisionId(String(t.divisionId))
                  }}
                  className={inputCls}
                >
                  <option value="">Sin torneo</option>
                  {tournaments.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={fieldLabel}>Enfrentamiento</label>
                <select
                  value={encounterId}
                  onChange={(e) => {
                    setEncounterId(e.target.value)
                    setTournamentId("")
                  }}
                  className={inputCls}
                >
                  <option value="">Ninguno</option>
                  {encounters.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
              {tournamentId ? (
                <label className="flex items-center gap-2.5 text-[13px] text-tx2">
                  <input
                    type="checkbox"
                    checked={isFinal}
                    onChange={(e) => setIsFinal(e.target.checked)}
                    className="h-4 w-4 accent-[#86B656]"
                  />
                  Es la partida final del torneo
                </label>
              ) : null}
              <label className="flex items-center gap-2.5 text-[13px] text-tx2">
                <input
                  type="checkbox"
                  checked={isDemo}
                  onChange={(e) => setIsDemo(e.target.checked)}
                  className="h-4 w-4 accent-[#86B656]"
                />
                Marcar como dato de demostración
              </label>
            </div>

            {imported ? (
              <div className="mt-4">
                <Notice kind="success">
                  Partida importada: {imported.label}.{" "}
                  <Link href={`/partidas/${imported.id}`} className="underline hover:text-tx1">
                    Verla en la web
                  </Link>{" "}
                  o{" "}
                  <Link href={`/admin/partidas/${imported.id}`} className="underline hover:text-tx1">
                    editar sus metadatos
                  </Link>
                  .
                </Notice>
              </div>
            ) : null}

            <div className="mt-4 flex items-center gap-3">
              <button
                type="button"
                disabled={busy || !importable || !!alreadyStored}
                className={buttonClass("primary")}
                onClick={confirmImport}
              >
                {busy ? "Importando…" : "Confirmar e importar"}
              </button>
              {!importable ? (
                <span className="text-[12.5px] text-tx3">Corrige los errores del PGN antes de importar.</span>
              ) : alreadyStored ? (
                <span className="text-[12.5px] text-tx3">Esta partida ya está almacenada.</span>
              ) : null}
            </div>
          </div>
        </section>
      ) : null}
    </div>
  )
}
