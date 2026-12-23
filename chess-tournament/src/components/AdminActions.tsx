"use client";

// ---------------------------------------------------------------------------
// Acciones administrativas (cliente, Supabase):
//  - PasswordForm: cambio de contraseña (Supabase Auth; verifica la actual
//    volviendo a autenticar antes de actualizarla).
//  - DeleteButton: borrado con confirmación; la operación la aporta el
//    componente que lo usa (escrituras directas con RLS, no hay API propia).
// ---------------------------------------------------------------------------

import { useRouter } from "next/navigation";
import { useState } from "react";
import { buttonClass } from "@/components/ui";
import { getSupabase } from "@/lib/supabase";

/** Formulario de cambio de contraseña (Supabase Auth). */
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
          const sb = getSupabase()
          // Verificar la contraseña actual volviendo a autenticar: Supabase
          // Auth no la pide al actualizar, así que la comprobamos aquí.
          const { data: userData } = await sb.auth.getUser()
          const email = userData.user?.email
          if (!email) throw new Error("No hay sesión con correo; vuelve a iniciar sesión.")
          const { error: signInError } = await sb.auth.signInWithPassword({ email, password: currentPassword })
          if (signInError) throw new Error("La contraseña actual no es correcta.")
          if (newPassword.length < 8) throw new Error("La nueva contraseña debe tener al menos 8 caracteres.")
          const { error: updateError } = await sb.auth.updateUser({ password: newPassword })
          if (updateError) throw updateError
          setState({ kind: "ok", msg: "Contraseña actualizada." })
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
        Cambia de vez en cuando la contraseña de tu cuenta de administrador (la gestiona Supabase Auth).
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

/** Botón de borrado con confirmación: la operación la aporta el llamador. */
export function DeleteButton({
  run,
  confirmText,
  label = "Eliminar",
  redirectTo,
  onDeleted,
}: {
  run: () => Promise<void>
  confirmText: string
  label?: string
  redirectTo?: string
  onDeleted?: () => void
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
            await run()
            onDeleted?.()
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
