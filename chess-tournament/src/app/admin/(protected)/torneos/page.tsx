import { PageContainer, PageTitle } from "@/components/ui";
import { TorneosAdminView } from "./view";

export const metadata = { title: "Torneos · Admin" };

export default function AdminTournamentsPage() {
  return (
    <PageContainer>
      <PageTitle
        title="Torneos"
        subtitle="Crea, edita y elimina torneos; registra finalistas, campeones y asocia la partida final de cada uno."
      />
      <TorneosAdminView />
    </PageContainer>
  );
}
