import { PageContainer, PageTitle } from "@/components/ui";
import { CategoriasAdminView } from "./view";

export const metadata = { title: "Categorías · Admin" };

export default function AdminDivisionsPage() {
  return (
    <PageContainer>
      <PageTitle
        title="Categorías y divisiones"
        subtitle="Las ocho divisiones del sistema. Sus nombres vienen fijados por la estructura de la comunidad; aquí puedes ajustar la descripción de cada una."
      />
      <CategoriasAdminView />
    </PageContainer>
  );
}
