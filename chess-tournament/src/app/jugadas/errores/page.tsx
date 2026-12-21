import { Suspense } from "react";
import { LoadingBlock } from "@/components/ui";
import { ErroresView } from "./view";

export const metadata = { title: "Errores determinantes" };

export default function ErroresPage() {
  return (
    <Suspense fallback={<LoadingBlock label="Cargando errores…" />}>
      <ErroresView />
    </Suspense>
  );
}
