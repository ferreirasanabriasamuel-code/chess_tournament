"use client";

// Contenido del panel de administración: estadísticas, últimas partidas,
// purga de datos de demostración (RPC purge_demo) y cambio de contraseña.

import { useState } from "react";
import Link from "next/link";
import { Card, Label, Notice } from "@/components/ui";
import { DemoPurgeButton, PasswordForm } from "@/components/AdminActions";
import { formatDate, resultShort } from "@/lib/format";
import { getAdminStats } from "@/lib/db-extensions";
import { useAsyncData } from "@/lib/use-async";

export function AdminDashboardView() {
  const [reloadKey, setReloadKey] = useState(0);
  const state = useAsyncData(() => getAdminStats(), [reloadKey]);
  const reload = () => setReloadKey((k) => k + 1);

  if (state.phase === "error") {
    return <Notice kind="error">No se pudieron cargar las estadísticas: {state.message}</Notice>;
  }
  if (state.phase !== "ready") {
    return <p className="text-[13px] text-tx3">Cargando datos del panel…</p>;
  }

  const { games, tournaments, encounters, brilliants, demoCount, recent } = state.data;
  const stats = [
    { value: games, label: "Partidas" },
    { value: tournaments, label: "Torneos" },
    { value: encounters, label: "Enfrentamientos" },
    { value: brilliants, label: "Jugadas brillantes" },
  ];

  return (
    <>
      <div className="mb-6 flex items-center justify-end gap-3">
        <Link
          href="/admin/partidas/importar"
          className="inline-flex h-[34px] items-center rounded-lg bg-accent px-3.5 text-[13.5px] font-semibold text-[#10130B] transition-colors hover:bg-accenthi"
        >
          Importar PGN
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label} className="!p-4">
            <p className="font-mono text-[22px] font-semibold leading-7 text-tx1">{s.value}</p>
            <Label className="mt-0.5">{s.label}</Label>
          </Card>
        ))}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[16px] font-semibold text-tx1">Últimas partidas importadas</h2>
            <Link href="/admin/partidas" className="text-[13px] font-medium text-tx2 hover:text-accenthi">
              Gestionar todas
            </Link>
          </div>
          {recent.length === 0 ? (
            <Card>
              <p className="text-[13px] text-tx3">
                Todavía no hay partidas. Empieza importando un PGN: el worker las analiza automáticamente.
              </p>
            </Card>
          ) : (
            <ul className="flex flex-col gap-2">
              {recent.map((g) => (
                <li key={g.id} className="flex items-center justify-between gap-3 rounded-lg border border-line bg-bg2 px-4 py-2.5">
                  <Link
                    href={`/admin/partidas/ver?id=${g.id}`}
                    className="min-w-0 flex-1 truncate text-[13.5px] text-tx1 hover:text-accenthi"
                  >
                    {g.white} <span className="text-tx3">vs</span> {g.black}
                  </Link>
                  <span className="shrink-0 font-mono text-[12px] text-tx2">{resultShort(g.result)}</span>
                  <span className="hidden shrink-0 text-[12px] text-tx3 sm:block">{formatDate(g.date)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="flex flex-col gap-4">
          <section>
            <h2 className="mb-3 text-[16px] font-semibold text-tx1">Datos de demostración</h2>
            <Card>
              <p className="text-[13px] leading-5 text-tx2">
                {demoCount > 0
                  ? `Hay ${demoCount} partida(s) de demostración marcadas como DEMO. Puedes eliminarlas todas para dejar la plataforma lista con datos reales.`
                  : "No hay datos de demostración en la base de datos."}
              </p>
              {demoCount > 0 ? <DemoPurgeButton onPurged={reload} /> : null}
            </Card>
          </section>
          <section>
            <h2 className="mb-3 text-[16px] font-semibold text-tx1">Seguridad</h2>
            <PasswordForm />
          </section>
        </div>
      </div>
    </>
  );
}
