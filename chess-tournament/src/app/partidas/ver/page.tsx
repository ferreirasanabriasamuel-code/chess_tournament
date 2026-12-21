import { Suspense } from "react";
import { LoadingBlock } from "@/components/ui";
import { PartidaVerView } from "./view";

export const metadata = { title: "Partida" };

// Detalle de partida por query param (?id=N&ply=P): la ruta es estática y los
// datos se piden a Supabase desde el navegador.
export default function PartidaVerPage() {
  return (
    <Suspense fallback={<LoadingBlock label="Cargando la partida…" />}>
      <PartidaVerView />
    </Suspense>
  );
}
