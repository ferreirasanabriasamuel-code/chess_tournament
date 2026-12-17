"use client";

// Acciones administrativas (cliente): purga de demo, cambio de contraseña,
// borrado con confirmación y envío de formularios.

import { useRouter } from "next/navigation";
import { useState } from "react";
import { buttonClass } from "@/components/ui";

async function api(url: string, method: string, body?: unknown) {
  const res = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error ?? "Error inesperado.")
  return data
}

export { api }

/** Botón para eliminar todos los datos de demostración. */
export function DemoPurgeButton() {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)

  return (
    <div className="mt-3">
      <button
        type="button"
        disabled={busy}
        className={buttonClass("danger")}
        onClick={async () => {
          if (!window.confirm("¿Eliminar TODOS los datos de demostración? Esta acción no se puede deshacer.")) return
          setBusy(true)
          try {
            const res = await api("/api/admin/purge-demo", "POST")
            setMsg(`Eliminadas ${res.deleted.games} partidas, ${res.deleted.tournaments} torneos y ${res.deleted.encounters} enfrentamientos de demostración.`)
            router.refresh()
          } catch (e) {
            setMsg(e instanceof Error ? e.message : "Error al eliminar.")
          } finally {
            setBusy(false)
          }
        }}
      >
        {busy ? "Eliminando…" : "Eliminar datos de demostración"}
      </button>
      {msg ? <p className="mt-2 text-[12.5px] text-tx2">{msg}</p> : null}
    </div>
  )
}

/** Formulario de cambio de contraseña. */
export function PasswordForm() {
  const [currentPassword, setCurrent] = useState("")
  const [newPassword, setNew] = useState("")
  const [state, setState] = useState<{ kind: "ok" | "error"; msg: string } | null>(null)
  const [busy, setBusy] = useState(false)

  return (
    <form
      className="rounded-[10px] border border-line bg-bg2 p-4"
      onSubmit={async (e) => {
        e.preventDefault()
        setBusy(true)
        setState(null)
        try {
          await api("/api/admin/password", "POST", { currentPassword, newPassword })
          setState({ kind: "ok", msg: "Contraseña actualizada. Vuelve a iniciar sesión." })
          setCurrent("")
          setNew("")
        } catch (err) {
          setState({ kind: "error", msg: err instanceof Error ? err.message : "Error." })
        } finally {
          setBusy(false)
        }
      }}
    >
      <p className="mb-3 text-[13px] leading-5 text-tx2">
        Cambia la contraseña del administrador. Todas las sesiones se cerrarán al hacerlo.
      </p>
      <input
        type="password"
        value={currentPassword}
        onChange={(e) => setCurrent(e.target.value)}
        placeholder="Contraseña actual"
        autoComplete="current-password"
        required
        className="mb-2 h-[36px] w-full rounded-lg border border-linest bg-bg3 px-3 text-[13.5px] text-tx1 placeholder:text-tx3 focus:border-accent focus:outline-none"
      />
      <input
        type="password"
        value={newPassword}
        onChange={(e) => setNew(e.target.value)}
        placeholder="Nueva contraseña (mínimo 8 caracteres)"
        autoComplete="new-password"
        required
        minLength={8}
        className="mb-3 h-[36px] w-full rounded-lg border border-linest bg-bg3 px-3 text-[13.5px] text-tx1 placeholder:text-tx3 focus:border-accent focus:outline-none"
      />
      {state ? (
        <p
          className={`mb-3 text-[12.5px] ${state.kind === "ok" ? "text-accenthi" : "text-danger"}`}
        >
          {state.msg}
        </p>
      ) : null}
      <button type="submit" disabled={busy} className={buttonClass("secondary")}>
        {busy ? "Guardando…" : "Cambiar contraseña"}
      </button>
    </form>
  )
}

/** Botón de borrado con confirmación. */
export function DeleteButton({
  url,
  confirmText,
  label = "Eliminar",
  redirectTo,
}: {
  url: string
  confirmText: string
  label?: string
  redirectTo?: string
}) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  return (
    <span className="inline-flex flex-col items-end">
      <button
        type="button"
        disabled={busy}
        className={buttonClass("danger")}
        onClick={async () => {
          if (!window.confirm(confirmText)) return
          setBusy(true)
          setError(null)
          try {
            await api(url, "DELETE")
            if (redirectTo) router.push(redirectTo)
            router.refresh()
          } catch (e) {
            setError(e instanceof Error ? e.message : "Error.")
          } finally {
            setBusy(false)
          }
        }}
      >
        {busy ? "Eliminando…" : label}
      </button>
      {error ? <span className="mt-1 text-[11.5px] text-danger">{error}</span> : null}
    </span>
  )
}
