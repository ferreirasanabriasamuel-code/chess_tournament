import { Suspense } from "react";
import { LoadingBlock } from "@/components/ui";
import { PartidasView } from "./view";

export const metadata = { title: "Partidas" };

export default function PartidasPage() {
  return (
    <Suspense fallback={<LoadingBlock label="Cargando partidas…" />}>
      <PartidasView />
    </Suspense>
  );
}
