"use client";

// Edición de una partida del panel (?id=N): panel de análisis (cola de GitHub
// Actions), metadatos, clasificaciones por jugada y sustitución del PGN.

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Breadcrumbs, ConfigNotice, EmptyState, LoadingBlock, Notice, PageContainer } from "@/components/ui";
import { GameEditForm, type EditableMove } from "@/components/admin/GameEditForm";
import { AnalysisPanel } from "@/components/admin/AnalysisPanel";
import { DeleteButton } from "@/components/AdminActions";
import { getSupabase } from "@/lib/supabase";
import { getDivisions, getGameForViewer, getTournamentsLight } from "@/lib/db";
import { useAsyncData } from "@/lib/use-async";

export function PartidaVerAdminView() {
  const params = useSearchParams();
  const gameId = Number(params.get("id") ?? "");
  const [reloadKey, setReloadKey] = useState(0);
  const reload = () => setReloadKey((k) => k + 1);

  const loader = useMemo(
    () => async () => {
      if (!(Number.isSafeInteger(gameId) && gameId > 0)) return null;
      const [data, divisions, tournaments] = await Promise.all([
        getGameForViewer(gameId),
        getDivisions(),
        getTournamentsLight(),
      ]);
      if (!data) return null;
      return {
        game: data.game,
        parsed: data.parsed,
        divisions: divisions.map((d) => ({ id: d.id, code: d.code, name: d.name, shortName: d.shortName })),
        tournaments: tournaments.map((t) => ({ id: t.id, name: t.name, divisionId: t.divisionId })),
      };
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [gameId, reloadKey]
  );
  const state = useAsyncData(loader, [gameId, reloadKey]);

  if (state.phase === "no-config") return <PageContainer><ConfigNotice /></PageContainer>;
  if (state.phase === "error") {
    return <PageContainer><Notice kind="error">No se pudo cargar la partida: {state.message}</Notice></PageContainer>;
  }
  if (state.phase === "loading") return <PageContainer><LoadingBlock label="Cargando la partida…" /></PageContainer>;
  const data = state.data;
  if (!data) {
    return (
      <PageContainer>
        <Breadcrumbs items={[{ label: "Admin", href: "/admin" }, { label: "Partidas", href: "/admin/partidas" }]} />
        <EmptyState title="Partida no encontrada" hint="Puede que el enlace sea antiguo o que la partida se haya eliminado." actionHref="/admin/partidas" actionLabel="Ver todas las partidas" />
      </PageContainer>
    );
  }

  const { game, parsed } = data;
  const moves: EditableMove[] = parsed.moves.map((m) => ({
    ply: m.ply,
    label: `${m.moveNumber}${m.color === "white" ? "." : "…"} ${m.san}`,
    san: m.san,
    classification: m.classification ?? null,
    classificationSource: m.classificationSource ?? null,
    evalText: m.evalText ?? null,
    comment: m.comment ?? null,
  }));

  return (
    <PageContainer>
      <Breadcrumbs
        items={[
          { label: "Admin", href: "/admin" },
          { label: "Partidas", href: "/admin/partidas" },
          { label: `${game.white} vs ${game.black}` },
        ]}
      />
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-semibold leading-7 text-tx1">
            {game.white} <span className="font-normal text-tx3">vs</span> {game.black}
          </h1>
          <p className="mt-1 text-[13px] text-tx2">
            {game.plyCount} media-jugadas · resultado {game.result} ·{" "}
            <Link href={`/partidas/ver?id=${game.id}`} className="text-accent hover:text-accenthi">
              ver en la web pública
            </Link>
          </p>
        </div>
        <DeleteButton
          run={async () => {
            const { error: deleteError } = await getSupabase().from("Game").delete().eq("id", game.id)
            if (deleteError) throw deleteError
          }}
          confirmText={`¿Eliminar la partida ${game.white} vs ${game.black}? Se borrarán también sus jugadas destacadas. Esta acción no se puede deshacer.`}
          label="Eliminar partida"
          redirectTo="/admin/partidas"
        />
      </div>

      <AnalysisPanel gameId={game.id} onChanged={reload} />

      <div className="mt-5">
        <GameEditForm
          gameId={game.id}
          initial={{
            white: game.white,
            black: game.black,
            date: (game.date ?? "").replace(/\./g, "-"),
            eco: game.eco ?? "",
            openingName: game.openingName ?? "",
            divisionId: game.divisionId ? String(game.divisionId) : "",
            tournamentId: game.tournamentId ? String(game.tournamentId) : "",
          }}
          divisions={data.divisions}
          tournaments={data.tournaments}
          moves={moves}
          pgnOriginal={game.pgnOriginal}
          reload={reload}
        />
      </div>
    </PageContainer>
  );
}
