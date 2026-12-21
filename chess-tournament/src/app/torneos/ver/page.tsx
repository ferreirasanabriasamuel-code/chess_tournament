import { Suspense } from "react";
import { LoadingBlock } from "@/components/ui";
import { TorneoVerView } from "./view";

export const metadata = { title: "Torneo" };

// Detalle de torneo por query param (?id=N).
export default function TorneoVerPage() {
  return (
    <Suspense fallback={<LoadingBlock label="Cargando el torneo…" />}>
      <TorneoVerView />
    </Suspense>
  );
}
