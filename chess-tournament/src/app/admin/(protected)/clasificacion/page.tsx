import { PageContainer, PageTitle } from "@/components/ui";
import { EnfrentamientosAdminView } from "../enfrentamientos/view";

export const metadata = { title: "Clasificación al Gran Torneo · Admin" };

export default function AdminQualificationPage() {
  return (
    <PageContainer>
      <PageTitle
        title="Clasificación al Gran Torneo"
        subtitle="Registra aquí las cuatro partidas decisivas: 1A vs 1B, 2A vs 2B, 3A vs 3B y 4A vs 4B. Los ganadores pasan automáticamente al Gran Torneo."
      />
      <EnfrentamientosAdminView qualificationOnly />
    </PageContainer>
  );
}
