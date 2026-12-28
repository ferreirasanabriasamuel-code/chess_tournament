import Link from "next/link";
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
      <div className="mb-4">
        <Link
          href="/admin/partidas/importar-masivo"
          className="inline-flex h-[34px] items-center rounded-lg border border-line bg-bg2 px-3.5 text-[13px] font-semibold text-tx1 transition-colors hover:border-accent"
        >
          Importar varias partidas desde ZIP
        </Link>
      </div>
      <ImportarAdminView />
      <p className="mt-6 text-[12.5px] leading-5 text-tx3">
        Formatos de anotación compatibles: NAG numérico ($1…), glifos (!, ?, !!, ??, !?, ?!), comentarios con
        clasificaciones en español o inglés («Brillante», «Blunder», …) y evaluaciones <span className="font-mono">[%eval …]</span>{" "}
        (formato lichess y derivados). El PGN original se conserva íntegro, incluidas las variantes.
      </p>
    </PageContainer>
  );
}
