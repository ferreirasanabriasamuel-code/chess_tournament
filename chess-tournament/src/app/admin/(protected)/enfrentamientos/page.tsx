import { PageContainer, PageTitle } from "@/components/ui";
import { EnfrentamientosAdminView } from "./view";

export const metadata = { title: "Enfrentamientos · Admin" };

export default function AdminEncountersPage() {
  return (
    <PageContainer>
      <PageTitle
        title="Enfrentamientos entre divisiones"
        subtitle="Gestiona los enfrentamientos habituales entre divisiones. Las cuatro partidas decisivas de clasificación al Gran Torneo tienen su propio apartado."
      />
      <EnfrentamientosAdminView />
    </PageContainer>
  );
}
