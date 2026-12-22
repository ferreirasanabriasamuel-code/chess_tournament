"use client";

// Torneos del panel: gestor CRUD con las divisiones y partidas disponibles.

import { useState } from "react";
import { ConfigNotice, Notice } from "@/components/ui";
import { TournamentManager } from "@/components/admin/TournamentManager";
import { getDivisions } from "@/lib/db";
import { getTournamentsForAdmin, getGamesOptions } from "@/lib/db-extensions";
import { useAsyncData } from "@/lib/use-async";

export function TorneosAdminView() {
  const [reloadKey, setReloadKey] = useState(0);
  const state = useAsyncData(
    async () => {
      const [divisions, tournaments, games] = await Promise.all([
        getDivisions(),
        getTournamentsForAdmin(),
        getGamesOptions(),
      ]);
      return {
        divisions: divisions.map((d) => ({ id: d.id, code: d.code, name: d.name, shortName: d.shortName })),
        tournaments,
        games,
      };
    },
    [reloadKey]
  );
  const reload = () => setReloadKey((k) => k + 1);

  if (state.phase === "no-config") return <ConfigNotice />;
  if (state.phase === "error") {
    return <Notice kind="error">No se pudieron cargar los torneos: {state.message}</Notice>;
  }
  if (state.phase !== "ready") {
    return <p className="text-[13px] text-tx3">Cargando torneos…</p>;
  }

  return (
    <TournamentManager
      divisions={state.data.divisions}
      tournaments={state.data.tournaments}
      games={state.data.games}
      reload={reload}
    />
  );
}
