"use client";

// Jugadas brillantes (clasificación «brilliant») con su partida y contexto.

import { Breadcrumbs, ConfigNotice, EmptyState, Notice, PageContainer, PageTitle } from "@/components/ui";
import { NotableMoveCard } from "@/components/NotableMoveCard";
import { getNotableMovesWithCards } from "@/lib/db";
import { useAsyncData } from "@/lib/use-async";

export function BrillantesView() {
  const state = useAsyncData(() => getNotableMovesWithCards(["brilliant"], 100), []);
  return (
    <PageContainer>
      <Breadcrumbs items={[{ label: "Inicio", href: "/" }, { label: "Jugadas destacadas" }, { label: "Brillantes" }]} />
      <PageTitle title="Jugadas brillantes" subtitle="Jugadas destacadas detectadas en el PGN o por el motor." />
      {state.phase === "no-config" ? <ConfigNotice />
      : state.phase === "error" ? <Notice kind="error">No se pudieron cargar las jugadas brillantes: {state.message}</Notice>
      : state.phase === "loading" ? null
      : state.data.length === 0 ? (
        <EmptyState title="Aún no hay jugadas brillantes" hint="Aparecen al importar PGN con jugadas anotadas o tras el análisis del motor." />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {state.data.map((c) => (<NotableMoveCard key={c.move.id} data={c} />))}
        </div>
      )}
    </PageContainer>
  );
}
