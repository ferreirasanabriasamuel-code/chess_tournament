"use client";

// Categorías del panel: las ocho divisiones con sus contadores y el editor
// de descripción. Los datos se piden a Supabase desde el navegador.

import { useState } from "react";
import { Card, ConfigNotice, Notice } from "@/components/ui";
import { DivisionEditor } from "@/components/admin/DivisionEditor";
import { getCategoriesOverview } from "@/lib/db-extensions";
import { useAsyncData } from "@/lib/use-async";

export function CategoriasAdminView() {
  const [reloadKey, setReloadKey] = useState(0);
  const state = useAsyncData(() => getCategoriesOverview(), [reloadKey]);
  const reload = () => setReloadKey((k) => k + 1);

  if (state.phase === "no-config") return <ConfigNotice />;
  if (state.phase === "error") {
    return <Notice kind="error">No se pudieron cargar las categorías: {state.message}</Notice>;
  }
  if (state.phase !== "ready") {
    return <p className="text-[13px] text-tx3">Cargando categorías…</p>;
  }

  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
      {state.data.map((d) => (
        <Card key={d.division.id}>
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-[14.5px] font-semibold text-tx1">
              <span className="rounded-md border border-linest bg-bg3 px-1.5 py-0.5 font-mono text-[12px] text-tx2">
                {d.division.shortName}
              </span>
              {d.division.name}
            </p>
          </div>
          <div className="mb-3 flex gap-4 text-[12px] text-tx3">
            <span>
              <span className="font-mono text-tx2">{d.tournamentCount}</span> torneos
            </span>
            <span>
              <span className="font-mono text-tx2">{d.gameCount}</span> partidas
            </span>
          </div>
          <DivisionEditor id={d.division.id} description={d.division.description ?? ""} onSaved={reload} />
        </Card>
      ))}
    </div>
  );
}
