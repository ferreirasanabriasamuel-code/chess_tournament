import { PageContainer, PageTitle } from "@/components/ui";
import { EnfrentamientosAdminView } from "./view";

export const metadata = { title: "Enfrentamientos · Admin" };

export default function AdminEncountersPage() {
  return (
    <PageContainer>
      <PageTitle
        title="Enfrentamientos entre divisiones"
        subtitle="Registra los duelos 1A vs 1B, 2A vs 2B, 3A vs 3B y 4A vs 4B. Los contadores públicos se calculan a partir de los resultados que registres aquí."
      />
      <EnfrentamientosAdminView />
    </PageContainer>
  );
}
