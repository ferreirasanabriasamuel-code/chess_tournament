"use client";

// Los cuatro duelos entre divisiones con sus contadores históricos.

import { Breadcrumbs, CardLink, ConfigNotice, EmptyState, Label, Notice, PageContainer, PageTitle } from "@/components/ui";
import { divisionShort } from "@/lib/format";
import { getMatchupsOverview } from "@/lib/db";
import { useAsyncData } from "@/lib/use-async";

export function EnfrentamientosView() {
  const state = useAsyncData(() => getMatchupsOverview(), []);
  return (
    <PageContainer>
      <Breadcrumbs items={[{ label: "Inicio", href: "/" }, { label: "Enfrentamientos" }]} />
      <PageTitle title="Enfrentamientos entre divisiones" subtitle="Historial y contador de victorias de cada duelo." />
      {state.phase === "no-config" ? <ConfigNotice />
      : state.phase === "error" ? <Notice kind="error">No se pudieron cargar los enfrentamientos: {state.message}</Notice>
      : state.phase === "loading" ? null
      : state.data.length === 0 ? <EmptyState title="Sin enfrentamientos registrados todavía" />
      : (
        <div className="flex flex-col gap-4">
          {state.data.map((m) => (
            <CardLink key={m.slug} href={`/enfrentamientos/ver?slug=${m.slug}`} className="!p-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex min-w-0 items-center gap-3">
                  <p className="text-[16px] font-semibold text-tx1">{m.label}</p>
                  <span className="text-[12.5px] text-tx3">{m.counters.total} encuentro{m.counters.total === 1 ? "" : "s"}</span>
                </div>
                <span className="text-[12.5px] font-medium text-accent group-hover:text-accenthi">Ver historial →</span>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-3">
                <div className="rounded-lg border border-line bg-bg3 px-3 py-2.5 text-center">
                  <p className="font-mono text-[22px] font-semibold leading-7 text-tx1">{m.counters.winsA}</p>
                  <Label className="!text-[10.5px]">Victorias {divisionShort(m.divisionA.code)}</Label>
                </div>
                <div className="rounded-lg border border-line bg-bg3 px-3 py-2.5 text-center">
                  <p className="font-mono text-[22px] font-semibold leading-7 text-tx1">{m.counters.draws}</p>
                  <Label className="!text-[10.5px]">Empates</Label>
                </div>
                <div className="rounded-lg border border-line bg-bg3 px-3 py-2.5 text-center">
                  <p className="font-mono text-[22px] font-semibold leading-7 text-tx1">{m.counters.winsB}</p>
                  <Label className="!text-[10.5px]">Victorias {divisionShort(m.divisionB.code)}</Label>
                </div>
              </div>
            </CardLink>
          ))}
        </div>
      )}
    </PageContainer>
  );
}
