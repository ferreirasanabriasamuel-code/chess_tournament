import { Suspense } from "react";
import { LoadingBlock } from "@/components/ui";
import { EnfrentamientosView } from "./view";

export const metadata = { title: "Enfrentamientos" };

export default function EnfrentamientosPage() {
  return (
    <Suspense fallback={<LoadingBlock label="Cargando enfrentamientos…" />}>
      <EnfrentamientosView />
    </Suspense>
  );
}
