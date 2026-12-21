import { Suspense } from "react";
import { LoadingBlock } from "@/components/ui";
import { EnfrentamientoVerView } from "./view";

export const metadata = { title: "Duelo entre divisiones" };

// Detalle de un pareo por query param (?slug=c1a-c1b).
export default function EnfrentamientoVerPage() {
  return (
    <Suspense fallback={<LoadingBlock label="Cargando el historial del duelo…" />}>
      <EnfrentamientoVerView />
    </Suspense>
  );
}
