import { Suspense } from "react";
import { GranTournamentAdminView } from "./view";
export default function GranTournamentAdminPage() {
  return <Suspense fallback={null}><GranTournamentAdminView /></Suspense>;
}
