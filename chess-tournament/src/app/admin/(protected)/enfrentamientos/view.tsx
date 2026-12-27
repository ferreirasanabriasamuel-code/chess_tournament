"use client";

// Enfrentamientos del panel: lista con contexto de divisiones resuelto en el
// cliente y gestor CRUD (escrituras directas con RLS).

import { useState } from "react";
import { ConfigNotice, Notice } from "@/components/ui";
import { EncounterManager } from "@/components/admin/EncounterManager";
import { getDivisions, MATCHUP_PAIRINGS } from "@/lib/db";
import { getAllEncountersForAdmin, getGamesOptions } from "@/lib/db-extensions";
import { useAsyncData } from "@/lib/use-async";

export function EnfrentamientosAdminView({ qualificationOnly = false }: { qualificationOnly?: boolean }) {
  const [reloadKey, setReloadKey] = useState(0);
  const state = useAsyncData(
    async () => {
      const [divisions, encounters, games] = await Promise.all([
        getDivisions(),
        getAllEncountersForAdmin(),
        getGamesOptions(),
      ]);
      const byId = new Map(divisions.map((d) => [d.id, d]));
      return {
        divisions: divisions.map((d) => ({ id: d.id, code: d.code, name: d.name, shortName: d.shortName })),
        encounters: encounters
          .map((e) => ({
            id: e.id,
            divisionACode: byId.get(e.divisionAId)?.code ?? `#${e.divisionAId}`,
            divisionBCode: byId.get(e.divisionBId)?.code ?? `#${e.divisionBId}`,
            date: e.date,
            playerA: e.playerA,
            playerB: e.playerB,
            playerAColor: e.playerAColor,
            result: e.result,
            gameId: e.gameId,
            notes: e.notes,
            isQualification: e.isQualification,
          }))
          .filter((e) => MATCHUP_PAIRINGS.some(([a, b]) => a === e.divisionACode && b === e.divisionBCode))
          .filter((e) => qualificationOnly ? e.isQualification : !e.isQualification),
        games,
      };
    },
    [reloadKey]
  );
  const reload = () => setReloadKey((k) => k + 1);

  if (state.phase === "no-config") return <ConfigNotice />;
  if (state.phase === "error") {
    return <Notice kind="error">No se pudieron cargar los enfrentamientos: {state.message}</Notice>;
  }
  if (state.phase !== "ready") {
    return <p className="text-[13px] text-tx3">Cargando enfrentamientos…</p>;
  }

  return (
    <EncounterManager
      divisions={state.data.divisions}
      encounters={state.data.encounters}
      games={state.data.games}
      pairings={MATCHUP_PAIRINGS}
      reload={reload}
      qualificationOnly={qualificationOnly}
    />
  );
}
