"use client";

// Listado de partidas del panel: análisis, contexto y acciones (ver / editar /
// borrar). Los datos se piden a Supabase desde el navegador.

import { useState } from "react";
import Link from "next/link";
import { ConfigNotice, Notice, Table, Td, Th } from "@/components/ui";
import { DeleteButton } from "@/components/AdminActions";
import { getSupabase } from "@/lib/supabase";
import { formatDate, resultShort } from "@/lib/format";
import { getGamesListForAdmin } from "@/lib/db-extensions";
import { useAsyncData } from "@/lib/use-async";

const ANALYSIS_LABEL: Record<string, string> = {
  none: "Sin analizar",
  pending: "En cola",
  in_progress: "Analizando…",
  analyzed: "Analizada",
  incomplete: "Incompleto",
  failed: "Fallido",
};

const ANALYSIS_COLOR: Record<string, string> = {
  none: "var(--color-tx3)",
  pending: "#D9B44A",
  in_progress: "#5C7CFA",
  analyzed: "#8BC34A",
  incomplete: "#D9B44A",
  failed: "#E5484D",
};

export function PartidasAdminView() {
  const [reloadKey, setReloadKey] = useState(0);
  const state = useAsyncData(() => getGamesListForAdmin(), [reloadKey]);
  const reload = () => setReloadKey((k) => k + 1);

  if (state.phase === "no-config") return <ConfigNotice />;
  if (state.phase === "error") {
    return <Notice kind="error">No se pudieron cargar las partidas: {state.message}</Notice>;
  }
  if (state.phase !== "ready") {
    return <p className="text-[13px] text-tx3">Cargando partidas…</p>;
  }

  const games = state.data;

  if (games.length === 0) {
    return (
      <div className="rounded-[10px] border border-dashed border-line px-6 py-10 text-center">
        <p className="text-sm text-tx2">No hay partidas almacenadas todavía.</p>
      </div>
    );
  }

  return (
    <Table>
      <thead>
        <tr>
          <Th className="w-14">#</Th>
          <Th>Blancas</Th>
          <Th>Negras</Th>
          <Th className="w-20">Result.</Th>
          <Th className="w-28">Fecha</Th>
          <Th className="w-28">Análisis</Th>
          <Th className="w-24">Clasific.</Th>
          <Th className="w-32">Contexto</Th>
          <Th className="w-52"></Th>
        </tr>
      </thead>
      <tbody>
        {games.map((g) => (
          <tr key={g.id} className="transition-colors hover:bg-white/[0.03]">
            <Td className="font-mono text-[12px] text-tx3">{g.id}</Td>
            <Td className="font-medium">{g.white}</Td>
            <Td className="font-medium">{g.black}</Td>
            <Td className="font-mono text-[12px] text-tx2">{resultShort(g.result)}</Td>
            <Td className="text-[12.5px] text-tx2">{formatDate(g.date)}</Td>
            <Td>
              <span
                className="inline-flex items-center gap-1.5 text-[12px] font-medium"
                style={{ color: ANALYSIS_COLOR[g.analysisStatus] ?? "var(--color-tx3)" }}
                title={g.analysisEngine ? `${g.analysisEngine} · profundidad ${g.analysisDepth ?? "—"}` : undefined}
              >
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: ANALYSIS_COLOR[g.analysisStatus] ?? "var(--color-tx3)" }}
                />
                {ANALYSIS_LABEL[g.analysisStatus] ?? g.analysisStatus}
              </span>
            </Td>
            <Td className="font-mono text-[12.5px] text-tx2">{g.notableCount}</Td>
            <Td className="text-[12px] text-tx2">
              {g.division ? <span className="mr-1.5 font-mono text-tx3">{g.division.shortName}</span> : null}
              {g.tournament ? <span className="block max-w-[140px] truncate">{g.tournament.name}</span> : null}
            </Td>
            <Td>
              <div className="flex items-center gap-1.5">
                <Link
                  href={`/partidas/ver?id=${g.id}`}
                  className="rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium text-tx2 hover:bg-white/[0.06] hover:text-tx1"
                >
                  Ver
                </Link>
                <Link
                  href={`/admin/partidas/ver?id=${g.id}`}
                  className="rounded-lg border border-linest bg-bg3 px-2.5 py-1.5 text-[12.5px] font-semibold text-tx1 transition-colors hover:border-accent"
                >
                  Editar
                </Link>
                <DeleteButton
                  run={async () => {
                    const { error: deleteError } = await getSupabase().from("Game").delete().eq("id", g.id)
                    if (deleteError) throw deleteError
                  }}
                  confirmText={`¿Eliminar la partida ${g.white} vs ${g.black}? Se borrarán también sus jugadas destacadas. Esta acción no se puede deshacer.`}
                  label="Borrar"
                  onDeleted={reload}
                />
              </div>
            </Td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}
