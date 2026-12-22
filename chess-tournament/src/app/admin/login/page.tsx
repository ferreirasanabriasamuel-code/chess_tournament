"use client";

// ---------------------------------------------------------------------------
// Inicio de sesión del panel con Supabase Auth. Las credenciales viven en la
// plataforma; el ROL se comprueba contra AdminProfile (RLS) una vez dentro.
// ---------------------------------------------------------------------------

import { useRouter } from "next/navigation";
import { useState } from "react";
import { buttonClass, ConfigNotice } from "@/components/ui";
import { getSupabase, isSupabaseConfigured, supabaseErrorMessage } from "@/lib/supabase";

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [recoveryLoading, setRecoveryLoading] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  async function sendPasswordLink() {
    setRecoveryLoading(true)
    setError(null)
    setNotice(null)
    try {
      if (!email.trim()) throw new Error("Escribe primero tu correo.")
      const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? ""
      // Sin barra final: en GitHub Pages el export estático sirve
      // /admin/set-password.html en la ruta SIN extensión; con barra final
      // buscaría /admin/set-password/index.html (no existe) y caería en el
      // 404 redirector.
      const redirectTo = `${window.location.origin}${basePath}/admin/set-password`
      const { error: recoveryError } = await getSupabase().auth.resetPasswordForEmail(email.trim(), { redirectTo })
      if (recoveryError) throw recoveryError
      setNotice("Te enviamos un enlace para crear o cambiar tu contraseña. Revisa tu correo.")
    } catch (err) {
      setError(supabaseErrorMessage(err))
    } finally {
      setRecoveryLoading(false)
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    let ok = false
    try {
      const { error: authError } = await getSupabase().auth.signInWithPassword({
        email: email.trim(),
        password,
      })
      if (authError) throw authError
      ok = true
      router.push("/admin")
      router.refresh()
    } catch (err) {
      const msg = supabaseErrorMessage(err)
      setError(
        msg.toLowerCase().includes("invalid login")
          ? "Correo o contraseña incorrectos."
          : `No se pudo iniciar sesión: ${msg}`
      )
    } finally {
      setLoading(false)
      if (isSupabaseConfigured && email.trim()) {
        void getSupabase()
          .rpc("log_login_attempt", { p_username: email.trim().toLowerCase(), p_success: ok })
          .then(() => undefined, () => undefined)
      }
    }
  }

  return (
    <div className="flex min-h-[calc(100vh-56px)] items-center justify-center px-4 lg:min-h-screen">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <svg width="36" height="36" viewBox="0 0 20 20" aria-hidden="true" className="mx-auto mb-3">
            <rect x="0.5" y="0.5" width="19" height="19" rx="4" fill="#1b1b1a" stroke="rgba(255,255,255,0.14)" />
            <rect x="2" y="2" width="8" height="8" rx="1" fill="#c9c6bd" />
            <rect x="10" y="2" width="8" height="8" rx="1" fill="#61615c" />
            <rect x="2" y="10" width="8" height="8" rx="1" fill="#61615c" />
            <rect x="10" y="10" width="8" height="8" rx="1" fill="#c9c6bd" />
          </svg>
          <h1 className="text-[20px] font-semibold text-tx1">Panel de administración</h1>
          <p className="mt-1 text-[13px] text-tx2">Acceso restringido a la gestión de Chess Tournament.</p>
        </div>
        {!isSupabaseConfigured ? (
          <ConfigNotice />
        ) : (
          <form onSubmit={onSubmit} className="rounded-[10px] border border-line bg-bg2 p-5">
            <label className="mb-1.5 block text-[12px] font-semibold uppercase tracking-[0.06em] text-tx2">
              Correo
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="username"
              required
              className="mb-4 h-[38px] w-full rounded-lg border border-linest bg-bg3 px-3 text-[14px] text-tx1 placeholder:text-tx3 focus:border-accent focus:outline-none"
              placeholder="admin@ejemplo.com"
            />
            <label className="mb-1.5 block text-[12px] font-semibold uppercase tracking-[0.06em] text-tx2">
              Contraseña
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
              className="mb-4 h-[38px] w-full rounded-lg border border-linest bg-bg3 px-3 text-[14px] text-tx1 placeholder:text-tx3 focus:border-accent focus:outline-none"
              placeholder="••••••••"
            />
            {notice ? (
              <p className="mb-3 rounded-lg border border-accent/40 bg-accent/10 px-3 py-2 text-[13px] text-tx1">{notice}</p>
            ) : null}
            {error ? (
              <p className="mb-3 rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-[13px] text-danger">
                {error}
              </p>
            ) : null}
            <button type="submit" disabled={loading} className={`${buttonClass("primary")} h-[38px] w-full`}>
              {loading ? "Comprobando…" : "Entrar"}
            </button>
            <button
              type="button"
              onClick={sendPasswordLink}
              disabled={recoveryLoading}
              className="mt-3 w-full text-[12px] text-tx2 underline underline-offset-4 disabled:opacity-50"
            >
              {recoveryLoading ? "Enviando enlace…" : "Crear o restablecer contraseña"}
            </button>
          </form>
        )}
        <p className="mt-4 text-center text-[12px] leading-4 text-tx3">
          Las cuentas se crean en Supabase Auth y se activan con un registro en{" "}
          <span className="font-mono">AdminProfile</span>; ver{" "}
          <span className="font-mono">docs/SUPABASE.md</span>.
        </p>
      </div>
    </div>
  )
}
