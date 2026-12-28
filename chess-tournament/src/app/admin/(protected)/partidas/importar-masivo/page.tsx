import { PageContainer, PageTitle } from "@/components/ui";
import { BulkImportFlow } from "@/components/admin/BulkImportFlow";

export const metadata = { title: "Importación masiva · Admin" };

export default function BulkImportPage() {
  return (
    <PageContainer>
      <PageTitle
        title="Importación masiva de partidas"
        subtitle="Sube un ZIP de PGN y asocia todas sus partidas a un torneo de una división."
      />
      <BulkImportFlow />
    </PageContainer>
  );
}
