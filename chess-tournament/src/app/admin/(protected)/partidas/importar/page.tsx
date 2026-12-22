import { PageContainer, PageTitle } from "@/components/ui";
import { ImportarAdminView } from "./view";

export const metadata = { title: "Importar PGN · Admin" };

export default function ImportPage() {
  return (
    <PageContainer>
      <PageTitle
        title="Importar partida desde PGN"
        subtitle="Flujo recomendado: analiza la partida con Mouseslip u otra herramienta, descarga el PGN anotado y súbelo aquí. Primero se revisa la información detectada y después se confirma."
      />
      <ImportarAdminView />
      <p className="mt-6 text-[12.5px] leading-5 text-tx3">
        Formatos de anotación compatibles: NAG numérico ($1…), glifos (!, ?, !!, ??, !?, ?!), comentarios con
        clasificaciones en español o inglés («Brillante», «Blunder», …) y evaluaciones <span className="font-mono">[%eval …]</span>{" "}
        (formato lichess y derivados). El PGN original se conserva íntegro, incluidas las variantes.
      </p>
    </PageContainer>
  );
}
