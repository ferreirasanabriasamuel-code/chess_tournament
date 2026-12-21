"use client";

// Lista de partidas con filtros por apertura (ECO) y división (?eco=C60&division=C1A).

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo } from "react";
import { Breadcrumbs, ConfigNotice, DemoBadge, EmptyState, Notice, PageContainer, PageTitle, Table, Td, Th } from "@/components/ui";
import { formatDate, resultShort } from "@/lib/format";
import { getGamesListWithContext } from "@/lib/db";
import { useAsyncData } from "@/lib/use-async";

export function PartidasView() {
  const params = useSearchParams();
  const eco = params.get("eco") ?? undefined;
  const division = params.get("division") ?? undefined;
  const loader = useMemo(() => () => getGamesListWithContext({ eco, divisionCode: division }), [eco, division]);
  const state = useAsyncData(loader, [eco, division]);

  return (
    <PageContainer>
      <Breadcrumbs items={[{ label: "Inicio", href: "/" }, { label: "Partidas" }]} />
      <PageTitle title="Partidas" subtitle={eco ? `Filtrado por apertura ${eco}` : undefined} />
      {state.phase === "no-config" ? <ConfigNotice />
      : state.phase === "error" ? <Notice kind="error">No se pudieron cargar las partidas: {state.message}</Notice>
      : state.phase === "loading" ? null
      : state.data.length === 0 ? (
        <EmptyState title="No hay partidas que coincidan" hint="Se importan desde el panel con PGN analizados." />
      ) : (
        <Table>
          <thead><tr>
            <Th>Blancas</Th><Th>Negras</Th><Th className="w-20">Resultado</Th>
            <Th className="w-32">Fecha</Th><Th className="w-28">Apertura</Th><Th className="w-44">Contexto</Th>
          </tr></thead>
          <tbody>
            {state.data.map((g) => (
              <tr key={g.id} className="group transition-colors hover:bg-white/[0.03]">
                <Td><Link href={`/partidas/ver?id=${g.id}`} className="font-medium text-tx1 group-hover:text-accenthi">{g.white}</Link></Td>
                <Td><Link href={`/partidas/ver?id=${g.id}`} className="font-medium text-tx1 group-hover:text-accenthi">{g.black}</Link></Td>
                <Td className="font-mono text-[12.5px] text-tx2">{resultShort(g.result)}</Td>
                <Td className="text-[12.5px] text-tx2">{formatDate(g.date)}</Td>
                <Td className="text-[12.5px] text-tx2">{g.eco ? <span className="font-mono text-tx3">{g.eco}</span> : "—"}</Td>
                <Td className="text-[12.5px] text-tx2">
                  <span className="flex items-center gap-1.5">
                    {g.isDemo ? <DemoBadge /> : null}
                    {g.division ? <Link href={`/categorias/ver?code=${g.division.code}`} className="font-mono text-tx3 hover:text-accenthi">{g.division.shortName}</Link> : null}
                    {g.tournament ? <Link href={`/torneos/ver?id=${g.tournament.id}`} className="max-w-[130px] truncate hover:text-accenthi">{g.tournament.name}</Link> : null}
                  </span>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      {eco ? (
        <p className="mt-4"><Link href="/partidas" className="text-[13px] font-medium text-tx2 hover:text-accenthi">← Quitar filtro de apertura</Link></p>
      ) : null}
    </PageContainer>
  );
}
