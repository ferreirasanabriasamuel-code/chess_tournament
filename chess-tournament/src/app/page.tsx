import { Suspense } from "react";
import { LoadingBlock } from "@/components/ui";
import { HomeView } from "./view";

export const metadata = { title: "Inicio" };

// Página prerenderizada: el shell se compila sin datos y la vista pide los
// números reales a Supabase desde el navegador (RLS, clave anon).
export default function HomePage() {
  return (
    <Suspense fallback={<LoadingBlock label="Cargando la portada…" />}>
      <HomeView />
    </Suspense>
  );
}
