"use client";

// Editor de la descripción de una división (escritura directa con RLS).

import { useState } from "react";
import { buttonClass } from "@/components/ui";
import { getSupabase, supabaseErrorMessage } from "@/lib/supabase";
import { capText } from "@/lib/validate";

export function DivisionEditor({
  id,
  description,
  onSaved,
}: {
  id: number
  description: string
  onSaved?: () => void
}) {
  const [value, setValue] = useState(description)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  return (
    <div>
      <label className="mb-1 block text-[11.5px] font-semibold uppercase tracking-[0.06em] text-tx2">
        Descripción
      </label>
      <textarea
        value={value}
        onChange={(e) => {
          setValue(e.target.value)
          setSaved(false)
        }}
        placeholder="p. ej. Grupo de nivel avanzado, torneos con ritmo clásico."
        className="min-h-[64px] w-full rounded-lg border border-linest bg-bg3 px-3 py-2 text-[13.5px] text-tx1 placeholder:text-tx3 focus:border-accent focus:outline-none"
      />
      {error ? <p className="mt-1.5 text-[12px] text-danger">{error}</p> : null}
      <div className="mt-2 flex items-center gap-3">
        <button
          type="button"
          disabled={busy || value === description}
          className={buttonClass("secondary")}
          onClick={async () => {
            setBusy(true)
            setError(null)
            try {
              const { error: updateError } = await getSupabase()
                .from("Division")
                .update({ description: capText(value, 300) })
                .eq("id", id)
              if (updateError) throw updateError
              setSaved(true)
              onSaved?.()
            } catch (e) {
              setError(supabaseErrorMessage(e))
            } finally {
              setBusy(false)
            }
          }}
        >
          {busy ? "Guardando…" : "Guardar"}
        </button>
        {saved ? <span className="text-[12.5px] text-accenthi">Guardado</span> : null}
      </div>
    </div>
  )
}
