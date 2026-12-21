import { Suspense } from "react";
import { LoadingBlock } from "@/components/ui";
import { CategoriaVerView } from "./view";

export const metadata = { title: "División" };

// Detalle de división por query param (?code=C1A).
export default function CategoriaVerPage() {
  return (
    <Suspense fallback={<LoadingBlock label="Cargando la división…" />}>
      <CategoriaVerView />
    </Suspense>
  );
}
