import { Suspense } from "react";
import { GranTournamentView } from "./view";
export default function GranTournamentPage() {
  return <Suspense fallback={null}><GranTournamentView /></Suspense>;
}
