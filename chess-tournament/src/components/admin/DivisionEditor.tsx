"use client";

// Editor de la descripción de una división.

import { useRouter } from "next/navigation";
import { useState } from "react";
import { buttonClass } from "@/components/ui";
import { api } from "@/components/AdminActions";

export function DivisionEditor({ id, description }: { id: number; description: string }) {
  const router = useRouter()
  const [value, setValue] = useState(description)
  const [busy, setBusy] = useState(false)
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
      <div className="mt-2 flex items-center gap-3">
        <button
          type="button"
          disabled={busy || value === description}
          className={buttonClass("secondary")}
          onClick={async () => {
            setBusy(true)
            try {
              await api(`/api/admin/divisions/${id}`, "PATCH", { description: value })
              setSaved(true)
              router.refresh()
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
