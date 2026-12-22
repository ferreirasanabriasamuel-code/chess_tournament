"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { buttonClass } from "@/components/ui";
import { getSupabase, isSupabaseConfigured, supabaseErrorMessage } from "@/lib/supabase";

export default function SetPasswordPage() {
  const [ready, setReady] = useState(false);
  const [hasSession, setHasSession] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    async function checkSession() {
      try {
        if (!isSupabaseConfigured) throw new Error("Supabase no está configurado en esta versión.");
        const { data, error: sessionError } = await getSupabase().auth.getSession();
        if (sessionError) throw sessionError;
        if (active) setHasSession(Boolean(data.session));
      } catch (err) {
        if (active) setError(supabaseErrorMessage(err));
      } finally {
        if (active) setReady(true);
      }
    }
    void checkSession();
    return () => { active = false; };
  }, []);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError("La contraseña debe tener al menos 8 caracteres.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Las contraseñas no coinciden.");
      return;
    }
    setLoading(true);
    try {
      const { error: updateError } = await getSupabase().auth.updateUser({ password });
      if (updateError) throw updateError;
      setSuccess(true);
      setPassword("");
      setConfirmPassword("");
    } catch (err) {
      setError(supabaseErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-[calc(100vh-56px)] items-center justify-center px-4">
      <section className="w-full max-w-sm">
        <h1 className="mb-2 text-center text-[20px] font-semibold text-tx1">Crear contraseña</h1>
        <p className="mb-6 text-center text-[13px] text-tx2">Configura la contraseña de tu cuenta de Chess Tournament.</p>
        {!ready ? (
          <p className="text-center text-[13px] text-tx2">Comprobando invitación…</p>
        ) : success ? (
          <div className="rounded-[10px] border border-line bg-bg2 p-5 text-center">
            <p className="mb-4 text-[14px] text-tx1">¡Contraseña guardada correctamente! Ya puedes iniciar sesión.</p>
            <Link href="/admin/login" className={buttonClass("primary")}>Ir al inicio de sesión</Link>
          </div>
        ) : !hasSession ? (
          <div className="rounded-[10px] border border-line bg-bg2 p-5">
            <p className="mb-4 text-[13px] text-tx2">No encontramos una sesión de invitación o recuperación activa. Solicita un enlace nuevo desde el inicio de sesión.</p>
            <Link href="/admin/login" className={buttonClass("primary")}>Volver al inicio de sesión</Link>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="rounded-[10px] border border-line bg-bg2 p-5">
            <label className="mb-1.5 block text-[12px] font-semibold uppercase tracking-[0.06em] text-tx2">Nueva contraseña</label>
            <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" minLength={8} required className="mb-4 h-[40px] w-full rounded-lg border border-linest bg-bg3 px-3 text-[14px] text-tx1 focus:border-accent focus:outline-none" />
            <label className="mb-1.5 block text-[12px] font-semibold uppercase tracking-[0.06em] text-tx2">Repetir contraseña</label>
            <input type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} autoComplete="new-password" minLength={8} required className="mb-4 h-[40px] w-full rounded-lg border border-linest bg-bg3 px-3 text-[14px] text-tx1 focus:border-accent focus:outline-none" />
            {error ? <p role="alert" className="mb-3 rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-[13px] text-danger">{error}</p> : null}
            <button type="submit" disabled={loading} className={`${buttonClass("primary")} h-[40px] w-full`}>{loading ? "Guardando…" : "Guardar contraseña"}</button>
          </form>
        )}
        {error && (!hasSession || !ready) ? <p role="alert" className="mt-3 text-center text-[12px] text-danger">{error}</p> : null}
      </section>
    </main>
  );
}
