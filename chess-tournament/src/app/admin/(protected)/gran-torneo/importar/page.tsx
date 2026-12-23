import { Suspense } from "react";
import { GranTournamentImportView } from "./view";
export default function GranTournamentImportPage() {
  return <Suspense fallback={null}><GranTournamentImportView /></Suspense>;
}
