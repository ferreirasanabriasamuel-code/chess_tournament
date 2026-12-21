import { Suspense } from "react";
import { LoadingBlock } from "@/components/ui";
import { CategoriasView } from "./view";

export const metadata = { title: "Categorías" };

export default function CategoriasPage() {
  return (
    <Suspense fallback={<LoadingBlock label="Cargando categorías…" />}>
      <CategoriasView />
    </Suspense>
  );
}
