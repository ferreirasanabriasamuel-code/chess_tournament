import { Suspense } from "react";
import { LoadingBlock } from "@/components/ui";
import { PartidaVerAdminView } from "./view";

export const metadata = { title: "Editar partida · Admin" };

// Detalle/edición de partida por query param (?id=N): la ruta es estática y
// los datos se piden a Supabase desde el navegador.
export default function AdminGameEditPage() {
  return (
    <Suspense fallback={<LoadingBlock label="Cargando la partida…" />}>
      <PartidaVerAdminView />
    </Suspense>
  );
}
