"use client";

// Importación de PGN en el panel: opciones de contexto (divisiones, torneos,
// enfrentamientos) + flujo de importación (parser en el navegador y RPC).

import { useState } from "react";
import { ConfigNotice, Notice } from "@/components/ui";
import { ImportFlow } from "@/components/admin/ImportFlow";
import { getDivisions, getTournamentsLight } from "@/lib/db";
import { getAllEncountersForAdmin } from "@/lib/db-extensions";
import { useAsyncData } from "@/lib/use-async";

export function ImportarAdminView() {
  const [reloadKey, setReloadKey] = useState(0);
  const state = useAsyncData(
    async () => {
      const [divisions, tournaments, encounters] = await Promise.all([
        getDivisions(),
        getTournamentsLight(),
        getAllEncountersForAdmin(),
      ]);
      const byId = new Map(divisions.map((d) => [d.id, d]));
      const encounterOptions = [] as { id: number; label: string }[];
      for (const e of encounters) {
        const a = byId.get(e.divisionAId);
        const b = byId.get(e.divisionBId);
        if (!a || !b) continue;
        encounterOptions.push({
          id: e.id,
          label: `${a.shortName} vs ${b.shortName} · ${e.playerA} – ${e.playerB}`,
        });
      }
      return {
        divisions: divisions.map((d) => ({ id: d.id, code: d.code, name: d.name, shortName: d.shortName })),
        tournaments: tournaments.map((t) => ({ id: t.id, name: t.name, divisionId: t.divisionId })),
        encounters: encounterOptions.reverse(),
      };
    },
    [reloadKey]
  );
  const reload = () => setReloadKey((k) => k + 1);

  if (state.phase === "no-config") return <ConfigNotice />;
  if (state.phase === "error") {
    return <Notice kind="error">No se pudieron cargar las opciones de importación: {state.message}</Notice>;
  }
  if (state.phase !== "ready") {
    return <p className="text-[13px] text-tx3">Cargando opciones de importación…</p>;
  }

  return (
    <ImportFlow
      divisions={state.data.divisions}
      tournaments={state.data.tournaments}
      encounters={state.data.encounters}
      onImported={reload}
    />
  );
}
