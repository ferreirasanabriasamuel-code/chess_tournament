"use client";

// Historial de torneos de una división (?code=C1A).

import { useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { Breadcrumbs, Card, CardLink, ConfigNotice, DemoBadge, EmptyState, Label, Notice, PageContainer, PageTitle } from "@/components/ui";
import { formatDate, resultLabel } from "@/lib/format";
import { getDivisionForPage } from "@/lib/db";
import { useAsyncData } from "@/lib/use-async";

export function CategoriaVerView() {
  const params = useSearchParams();
  const code = (params.get("code") ?? "").toUpperCase();
  const loader = useMemo(() => () => getDivisionForPage(code), [code]);
  const state = useAsyncData(loader, [code]);

  if (state.phase === "no-config") return <PageContainer><ConfigNotice /></PageContainer>;
  if (state.phase === "error") return <PageContainer><Notice kind="error">No se pudo cargar la división: {state.message}</Notice></PageContainer>;
  if (state.phase === "loading") return null;
  const data = state.data;
  if (!data) {
    return (
      <PageContainer>
        <Breadcrumbs items={[{ label: "Inicio", href: "/" }, { label: "Categorías", href: "/categorias" }]} />
        <EmptyState title="División no encontrada" hint="El código de la URL no corresponde a ninguna división registrada." actionHref="/categorias" actionLabel="Ver todas las categorías" />
      </PageContainer>
    );
  }
  const { division, tournaments, gameCount } = data;
  return (
    <PageContainer>
      <Breadcrumbs items={[{ label: "Inicio", href: "/" }, { label: "Categorías", href: "/categorias" }, { label: division.name }]} />
      <PageTitle title={division.name} subtitle={division.description ?? (division.categoryNumber === 1 ? "Máximo nivel competitivo de la comunidad." : division.categoryNumber === 4 ? "Nivel principiante de la comunidad." : `Nivel ${division.categoryNumber} de la comunidad.`)} />
      <div className="mb-6 flex gap-3">
        <Card className="!p-3"><p className="font-mono text-[18px] font-semibold text-tx1">{tournaments.length}</p><Label>Torneos</Label></Card>
        <Card className="!p-3"><p className="font-mono text-[18px] font-semibold text-tx1">{gameCount}</p><Label>Partidas</Label></Card>
      </div>
      <h2 className="mb-3 text-[16px] font-semibold text-tx1">Historial de torneos</h2>
      {tournaments.length === 0 ? (
        <EmptyState title="Aún no hay torneos en esta división" hint="Los torneos se registran desde el panel de administración." />
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {tournaments.map((t) => (
            <CardLink key={t.id} href={`/torneos/ver?id=${t.id}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 text-[14.5px] font-semibold text-tx1">
                    <span className="truncate">{t.name}</span>
                    {t.isDemo ? <DemoBadge /> : null}
                  </p>
                  <p className="mt-1 text-[12.5px] text-tx3">{formatDate(t.date)}</p>
                </div>
                {t.finalGameId ? <span className="shrink-0 rounded-md border border-linest bg-bg3 px-1.5 py-0.5 text-[11px] font-medium text-tx2">Final disponible</span> : null}
              </div>
              {t.champion || t.finalist1 || t.finalist2 ? (
                <div className="mt-3 border-t border-line pt-3 text-[13px] leading-5">
                  {t.champion ? (
                    <p className="text-tx2">Campeón: <span className="flex items-center gap-1.5 font-medium text-tx1">{t.champion}<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#D9A521" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-label="Campeón" role="img"><path d="M3 8l4 4 5-7 5 7 4-4v9H3V8Z" /></svg></span></p>
                  ) : null}
                  {t.finalist1 && t.finalist2 ? <p className="text-tx2">Finalistas: <span className="text-tx1">{t.finalist1}</span> · <span className="text-tx1">{t.finalist2}</span></p> : null}
                  {t.result ? <p className="text-tx3">{resultLabel(t.result)}</p> : null}
                </div>
              ) : null}
            </CardLink>
          ))}
        </div>
      )}
    </PageContainer>
  );
}
