import Link from "next/link";
import { PageContainer, PageTitle } from "@/components/ui";
import { PartidasAdminView } from "./view";

export const metadata = { title: "Partidas · Admin" };

export default function AdminGamesPage() {
  return (
    <PageContainer>
      <PageTitle
        title="Partidas"
        subtitle="Consulta, edita o elimina las partidas almacenadas. Para añadir nuevas, importa un PGN."
        actions={
          <Link
            href="/admin/partidas/importar"
            className="inline-flex h-[34px] items-center rounded-lg bg-accent px-3.5 text-[13.5px] font-semibold text-[#10130B] transition-colors hover:bg-accenthi"
          >
            Importar PGN
          </Link>
        }
      />
      <PartidasAdminView />
    </PageContainer>
  );
}
