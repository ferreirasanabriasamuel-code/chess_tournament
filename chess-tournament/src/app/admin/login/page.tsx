"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { buttonClass } from "@/components/ui";

export default function LoginPage() {
  const router = useRouter()
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error ?? "No se pudo iniciar sesión.")
      } else {
        router.push("/admin")
        router.refresh()
      }
    } catch {
      setError("Error de conexión. Inténtalo de nuevo.")
    } finally {
      setLoading(false)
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
        <form onSubmit={onSubmit} className="rounded-[10px] border border-line bg-bg2 p-5">
          <label className="mb-1.5 block text-[12px] font-semibold uppercase tracking-[0.06em] text-tx2">
            Usuario
          </label>
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
            required
            className="mb-4 h-[38px] w-full rounded-lg border border-linest bg-bg3 px-3 text-[14px] text-tx1 placeholder:text-tx3 focus:border-accent focus:outline-none"
            placeholder="admin"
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
          {error ? (
            <p className="mb-3 rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-[13px] text-danger">
              {error}
            </p>
          ) : null}
          <button type="submit" disabled={loading} className={`${buttonClass("primary")} h-[38px] w-full`}>
            {loading ? "Comprobando…" : "Entrar"}
          </button>
        </form>
        <p className="mt-4 text-center text-[12px] leading-4 text-tx3">
          Las credenciales se configuran con las variables de entorno del proyecto
          (<span className="font-mono">ADMIN_USERNAME</span> / <span className="font-mono">ADMIN_PASSWORD</span>)
          al ejecutar <span className="font-mono">npm run seed</span>.
        </p>
      </div>
    </div>
  )
}
