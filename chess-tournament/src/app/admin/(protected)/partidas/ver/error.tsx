"use client";

import { useEffect } from "react";
import { PageContainer } from "@/components/ui";

export default function AdminGameEditError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[admin/partidas/ver] Error boundary:", error);
  }, [error]);

  return (
    <PageContainer>
      <div className="mx-auto mt-8 max-w-[720px] rounded-xl border border-danger/40 bg-bg2 p-5">
        <h1 className="text-lg font-semibold text-tx1">No se pudo abrir la edición de la partida</h1>
        <p className="mt-2 text-sm text-tx2">
          La pantalla de administración encontró un error inesperado. El detalle técnico aparece debajo
          para poder corregir la causa sin modificar los datos de la partida.
        </p>
        <pre className="mt-4 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-bginset p-3 text-xs text-danger">
          {error.message || "Error sin mensaje"}
          {error.digest ? `\nCódigo: ${error.digest}` : ""}
        </pre>
        <button
          type="button"
          onClick={() => reset()}
          className="mt-4 inline-flex h-9 items-center rounded-lg border border-linest bg-bg3 px-4 text-sm font-semibold text-tx1 hover:border-accent"
        >
          Volver a intentar
        </button>
      </div>
    </PageContainer>
  );
}
