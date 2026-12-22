"use client";

// Aperturas según los metadatos ECO de los PGN importados.

import Link from "next/link";
import { Breadcrumbs, ConfigNotice, EmptyState, Notice, PageContainer, PageTitle, Table, Td, Th } from "@/components/ui";
import { getOpenings } from "@/lib/db";
import { useAsyncData } from "@/lib/use-async";

export function AperturasView() {
  const state = useAsyncData(() => getOpenings(), []);
  return (
    <PageContainer>
      <Breadcrumbs items={[{ label: "Inicio", href: "/" }, { label: "Jugadas destacadas" }, { label: "Aperturas" }]} />
      <PageTitle title="Aperturas" subtitle="Según los metadatos ECO de los PGN." />
      {state.phase === "no-config" ? <ConfigNotice />
      : state.phase === "error" ? <Notice kind="error">No se pudieron cargar las aperturas: {state.message}</Notice>
      : state.phase === "loading" ? null
      : state.data.openings.length === 0 ? (
        <EmptyState title="Ninguna partida tiene información de apertura" hint="Se completa al importar PGN con encabezados ECO/Opening." />
      ) : (
        <Table>
          <thead><tr><Th className="w-16">ECO</Th><Th>Apertura</Th><Th className="w-24">Partidas</Th><Th className="w-44">Resultados (1–0 / ½–½ / 0–1)</Th><Th className="w-40">Última vez</Th><Th className="w-36"></Th></tr></thead>
          <tbody>
            {state.data.openings.map((o, i) => {
              const key = `${o.eco ?? "sin-eco"}-${i}`;
              const playersList = [...o.players].slice(0, 6).join(", ") + (o.players.size > 6 ? "…" : "");
              return (
                <tr key={key} className="transition-colors hover:bg-white/[0.03]">
                  <Td className="font-mono text-[12.5px] text-tx2">{o.eco ?? "—"}</Td>
                  <Td><span className="block font-medium">{o.name}</span><span className="mt-0.5 block max-w-md truncate text-[11.5px] text-tx3" title={playersList}>{playersList}</span></Td>
                  <Td className="font-mono text-[13px] text-tx2">{o.count}</Td>
                  <Td><span className="font-mono text-[12.5px] text-tx2"><span className="text-tx1">{o.whiteWins}</span> / <span className="text-tx3">{o.draws}</span> / <span className="text-tx1">{o.blackWins}</span></span></Td>
                  <Td className="text-[12.5px] text-tx2">{o.lastDate ? o.lastDate.replace(/\./g, "-") : "—"}</Td>
                  <Td>
                    {o.eco ? <Link href={`/partidas?eco=${encodeURIComponent(o.eco)}`} className="whitespace-nowrap text-[12.5px] font-medium text-accent hover:text-accenthi">Ver partidas →</Link> : <span className="text-[12px] text-tx3">Sin ECO</span>}
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      )}
      {state.phase === "ready" && state.data.unknownCount > 0 ? (
        <div className="mt-4"><Notice kind="info">{state.data.unknownCount} partida{state.data.unknownCount === 1 ? "" : "s"} sin apertura identificada.</Notice></div>
      ) : null}
    </PageContainer>
  );
}
