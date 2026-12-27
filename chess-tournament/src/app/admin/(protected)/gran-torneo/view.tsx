"use client";
import { ConfigNotice, Notice } from "@/components/ui";
import { GranTournamentAdmin } from "@/components/admin/GranTournamentAdmin";
import { getGranTournamentData } from "@/lib/gran-torneo";
import { useAsyncData } from "@/lib/use-async";
export function GranTournamentAdminView() {
  const state = useAsyncData(() => getGranTournamentData(), []);
  if (state.phase === "no-config") return <ConfigNotice />;
  if (state.phase === "error") return <Notice kind="error">No se pudo cargar el Gran Torneo: {state.message}</Notice>;
  if (state.phase !== "ready") return <p className="text-[13px] text-tx3">Cargando Gran Torneo…</p>;
  if (!state.data) return <Notice kind="warning">No se encontró la configuración del Gran Torneo.</Notice>;
  return <div className="mx-auto w-full max-w-[1000px] px-4 py-8 lg:px-6"><h1 className="mb-1 text-[22px] font-semibold text-tx1">Administrar Gran Torneo</h1><p className="mb-6 text-[13px] text-tx2">Los cuatro representantes llegan automáticamente desde las partidas decisivas entre divisiones. Administra las semifinales y la gran final.</p><GranTournamentAdmin data={state.data} reload={() => window.location.reload()} /></div>;
}
