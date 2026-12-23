"use client";

import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { ImportFlow } from "@/components/admin/ImportFlow";
import { Notice, PageContainer } from "@/components/ui";
import { getSupabase } from "@/lib/supabase";

const stages = {
  semi1GameId: "Semifinal 1",
  semi2GameId: "Semifinal 2",
  finalGameId: "Gran Final",
} as const;
type Stage = keyof typeof stages;

export function GranTournamentImportView() {
  const params = useSearchParams();
  const router = useRouter();
  const stage = params.get("stage") as Stage | null;
  if (!stage || !(stage in stages)) return <PageContainer><Notice kind="error">Fase de Gran Torneo no válida.</Notice><Link href="/admin/gran-torneo" className="mt-3 inline-block text-accent">Volver al Gran Torneo</Link></PageContainer>;
  async function attach(gameId: number) {
    const { error } = await getSupabase().from("GranTournament").update({ [stage]: gameId, updatedAt: new Date().toISOString() }).eq("id", 1);
    if (error) throw error;
    router.push("/admin/gran-torneo");
    router.refresh();
  }
  return <PageContainer>
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div><p className="text-[11px] font-semibold uppercase tracking-wider text-accent">Gran Torneo</p><h1 className="mt-1 text-[21px] font-semibold text-tx1">Importar · {stages[stage]}</h1></div>
      <Link href="/admin/gran-torneo" className="text-[13px] font-medium text-tx2 hover:text-tx1">← Volver al cuadro</Link>
    </div>
    <ImportFlow divisions={[]} tournaments={[]} encounters={[]} granTournamentMode onImported={attach} />
  </PageContainer>;
}
