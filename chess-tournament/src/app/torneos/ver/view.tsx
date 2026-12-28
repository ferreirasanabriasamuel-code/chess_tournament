"use client";

// Detalle de un torneo (?id=N): información, partida final y resto de partidas.

import Link from "next/link";
import { useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { Breadcrumbs, Card, ConfigNotice, EmptyState, Label, Notice, PageContainer, PageTitle, Table, Td, Th } from "@/components/ui";
import { formatDate, resultLabel } from "@/lib/format";
import { getTournamentForPage } from "@/lib/db";
import { useAsyncData } from "@/lib/use-async";
import { ChampionCrown } from "@/components/ChampionCrown";

export function TorneoVerView() {
  const params = useSearchParams();
  const tournamentId = Number(params.get("id") ?? "");
  const loader = useMemo(
    () => () => (Number.isSafeInteger(tournamentId) && tournamentId > 0 ? getTournamentForPage(tournamentId) : Promise.resolve(null)),
    [tournamentId]
  );
  const state = useAsyncData(loader, [tournamentId]);

  if (state.phase === "no-config") return <PageContainer><ConfigNotice /></PageContainer>;
  if (state.phase === "error") return <PageContainer><Notice kind="error">No se pudo cargar el torneo: {state.message}</Notice></PageContainer>;
  if (state.phase === "loading") return null;
  const data = state.data;
  if (!data) {
    return (
      <PageContainer>
        <Breadcrumbs items={[{ label: "Inicio", href: "/" }, { label: "Categorías", href: "/categorias" }]} />
        <EmptyState title="Torneo no encontrado" hint="Puede que el enlace sea antiguo o que el torneo se haya eliminado." actionHref="/categorias" actionLabel="Ver todas las categorías" />
      </PageContainer>
    );
  }
  const { tournament, division, finalGame, games } = data;
  const info: { label: string; value: React.ReactNode }[] = [
    { label: "División", value: division ? <Link href={`/categorias/ver?code=${division.code}`} className="hover:text-accenthi">{division.name.replace(/\s*[—–-]\s*/g, " / ")}</Link> : "—" },
    { label: "Fecha", value: formatDate(tournament.date) },
    { label: "Finalistas", value: tournament.finalist1 && tournament.finalist2 ? `${tournament.finalist1} · ${tournament.finalist2}` : "—" },
    { label: "Campeón", value: tournament.champion ? (<span className="flex items-center gap-1.5 font-semibold text-tx1">{tournament.champion}<ChampionCrown tier="gold" size={13} /></span>) : "—" },
    { label: "Resultado", value: tournament.result ? resultLabel(tournament.result) : "—" },
  ];
  return (
    <PageContainer>
      <Breadcrumbs items={[{ label: "Inicio", href: "/" }, { label: "Categorías", href: "/categorias" }, ...(division ? [{ label: division.name.replace(/\s*[—–-]\s*/g, " / "), href: `/categorias/ver?code=${division.code}` }] : []), { label: tournament.name }]} />
      <PageTitle title={<span className="flex flex-wrap items-center gap-3">{tournament.name}</span>} />
      <Card>
        <dl className="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
          {info.map((row) => (
            <div key={row.label}><dt><Label>{row.label}</Label></dt><dd className="mt-1 text-[13.5px] leading-5 text-tx2">{row.value}</dd></div>
          ))}
        </dl>
      </Card>
      {tournament.notes?.trim() ? (
        <section className="mt-6">
          <h2 className="mb-2 text-[12px] font-semibold uppercase tracking-[0.08em] text-tx3">Breve descripción</h2>
          <p className="whitespace-pre-line text-[13.5px] leading-6 text-tx2">{tournament.notes}</p>
        </section>
      ) : null}
      <h2 className="mb-3 mt-8 text-[16px] font-semibold text-tx1">Partida final</h2>
      {finalGame ? (
        <Link href={`/partidas/ver?id=${finalGame.id}`} className="flex items-center justify-between gap-3 rounded-[10px] border border-accent/30 bg-accentdim px-4 py-3.5 transition-colors hover:border-accent/60">
          <span className="min-w-0 text-[14px] font-medium text-tx1">{finalGame.white} <span className="text-tx3">vs</span> {finalGame.black}</span>
          <span className="shrink-0 text-[13px] font-semibold text-accenthi">Ver partida →</span>
        </Link>
      ) : (<EmptyState title="Sin partida final asociada" hint="Se asocia desde el panel de administración." />)}
      <h2 className="mb-3 mt-8 text-[16px] font-semibold text-tx1">Partidas del torneo <span className="ml-1 font-mono text-[13px] text-tx3">({games.length})</span></h2>
      {games.length === 0 ? (<EmptyState title="Este torneo no tiene partidas registradas" />) : (
        <Table>
          <thead><tr><Th>Blancas</Th><Th>Negras</Th><Th className="w-24">Resultado</Th><Th className="w-32">Fecha</Th><Th className="w-32">Apertura</Th><Th className="w-24"></Th></tr></thead>
          <tbody>
            {games.map((g) => (
              <tr key={g.id} className="transition-colors hover:bg-white/[0.03]">
                <Td><Link href={`/partidas/ver?id=${g.id}`} className="font-medium hover:text-accenthi">{g.white}</Link></Td>
                <Td><Link href={`/partidas/ver?id=${g.id}`} className="font-medium hover:text-accenthi">{g.black}</Link></Td>
                <Td className="font-mono text-[12.5px] text-tx2">{tournament.result ?? g.result}</Td>
                <Td className="text-[12.5px] text-tx2">{formatDate(g.date)}</Td>
                <Td className="text-[12.5px] text-tx2">{g.eco ? <span className="font-mono text-tx3">{g.eco}</span> : "—"}</Td>
                <Td><Link href={`/partidas/ver?id=${g.id}`} className="text-[12.5px] font-medium text-accent hover:text-accenthi">Ver →</Link></Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </PageContainer>
  );
}
