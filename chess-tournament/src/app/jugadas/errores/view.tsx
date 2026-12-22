"use client";

// Errores determinantes con filtro por tipo (?tipo=inaccuracy|mistake|miss|blunder).

import Link from "next/link";
import { useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { Breadcrumbs, ConfigNotice, EmptyState, Notice, PageContainer, PageTitle } from "@/components/ui";
import { NotableMoveCard } from "@/components/NotableMoveCard";
import { ERROR_CLASSIFICATIONS, CLASSIFICATIONS } from "@/lib/pgn/classifications";
import { getNotableMovesWithCards, getNotableMoveCounts } from "@/lib/db";
import { useAsyncData } from "@/lib/use-async";

const FILTERS: { key: string | null; label: string }[] = [
  { key: null, label: "Todos" }, { key: "inaccuracy", label: "Imprecisión" },
  { key: "mistake", label: "Error" }, { key: "miss", label: "Fallo" },
  { key: "blunder", label: "Error garrafal" },
];

export function ErroresView() {
  const params = useSearchParams();
  const tipo = params.get("tipo");
  const validType = tipo && ERROR_CLASSIFICATIONS.includes(tipo as never) ? tipo : null;
  const loader = useMemo(
    () => async () => {
      const [cards, counts] = await Promise.all([
        getNotableMovesWithCards(validType ? [validType] : [...ERROR_CLASSIFICATIONS], 100),
        getNotableMoveCounts([...ERROR_CLASSIFICATIONS]),
      ]);
      return { cards, counts };
    },
    [validType]
  );
  const state = useAsyncData(loader, [validType]);

  return (
    <PageContainer>
      <Breadcrumbs items={[{ label: "Inicio", href: "/" }, { label: "Jugadas destacadas" }, { label: "Errores" }]} />
      <PageTitle title="Errores determinantes" subtitle="Jugadas que entregaron ventaja, según el PGN o el motor." />
      <div className="mb-5 flex flex-wrap items-center gap-2">
        {FILTERS.map((f) => {
          const active = validType === f.key;
          const count = f.key ? (state.phase === "ready" ? state.data.counts[f.key] ?? 0 : 0) : (state.phase === "ready" ? Object.values(state.data.counts).reduce((s, c) => s + c, 0) : 0);
          return (
            <Link key={f.label} href={f.key ? `/jugadas/errores?tipo=${f.key}` : "/jugadas/errores"}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-[12.5px] font-medium transition-colors ${active ? "border-accent/60 bg-accentdim text-tx1" : "border-linest bg-bg3 text-tx2 hover:border-accent/40 hover:text-tx1"}`}>
              {f.key ? <span aria-hidden="true" className="h-[7px] w-[7px] rounded-full" style={{ backgroundColor: CLASSIFICATIONS[f.key as keyof typeof CLASSIFICATIONS].color }} /> : null}
              {f.label}<span className="font-mono text-[11px] text-tx3">{count}</span>
            </Link>
          );
        })}
      </div>
      {state.phase === "no-config" ? <ConfigNotice />
      : state.phase === "error" ? <Notice kind="error">No se pudieron cargar los errores: {state.message}</Notice>
      : state.phase === "loading" ? null
      : state.data.cards.length === 0 ? (
        <EmptyState title="No hay errores registrados con este filtro" hint="Se detectan a partir de las anotaciones del PGN o del análisis del motor." />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {state.data.cards.map((c) => (<NotableMoveCard key={c.move.id} data={c} />))}
        </div>
      )}
    </PageContainer>
  );
}
