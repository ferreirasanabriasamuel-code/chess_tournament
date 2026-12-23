import { PageContainer, PageTitle } from "@/components/ui";
import { AdminDashboardView } from "./view";

export const metadata = { title: "Panel de administración" };

export default function AdminPage() {
  return (
    <PageContainer>
      <PageTitle
        title="Panel de administración"
        subtitle="Gestiona torneos, enfrentamientos y partidas. Las jugadas destacadas se alimentan automáticamente de los PGN importados y las aperturas se gestionan de forma manual."
      />
      <AdminDashboardView />
    </PageContainer>
  );
}
