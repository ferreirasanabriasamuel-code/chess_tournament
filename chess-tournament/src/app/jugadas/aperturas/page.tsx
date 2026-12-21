import { Suspense } from "react";
import { LoadingBlock } from "@/components/ui";
import { AperturasView } from "./view";

export const metadata = { title: "Aperturas" };

export default function AperturasPage() {
  return (
    <Suspense fallback={<LoadingBlock label="Cargando aperturas…" />}>
      <AperturasView />
    </Suspense>
  );
}
