import { Suspense } from "react";
import { LoadingBlock } from "@/components/ui";
import { BrillantesView } from "./view";

export const metadata = { title: "Jugadas brillantes" };

export default function BrillantesPage() {
  return (
    <Suspense fallback={<LoadingBlock label="Cargando jugadas brillantes…" />}>
      <BrillantesView />
    </Suspense>
  );
}
