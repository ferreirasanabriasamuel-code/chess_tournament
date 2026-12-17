import Link from "next/link";
import { Board } from "@/components/chess/Board";
import { ClassificationBadge } from "@/components/chess/ClassificationBadge";
import { CLASSIFICATIONS, type ClassificationKey } from "@/lib/pgn/classifications";
import { cleanComment, formatDate } from "@/lib/format";
import { DemoBadge } from "@/components/ui";

export interface NotableMoveCardData {
  id: number;
  ply: number;
  moveNumber: number;
  color: string;
  san: string;
  classification: string;
  comment?: string | null;
  evalText?: string | null;
  fenBefore: string;
  fenAfter: string;
  game: {
    id: number;
    white: string;
    black: string;
    date?: string | null;
    event?: string | null;
    isDemo: boolean;
    tournament?: { id: number; name: string } | null;
    division?: { code: string; shortName: string; name: string } | null;
    encounter?: {
      id: number
      divisionA: { code: string; shortName: string }
      divisionB: { code: string; shortName: string }
    } | null
  }
}

/**
 * Tarjeta de jugada destacada: mini-tablero con la posición ANTES de la
 * jugada y sus casillas origen/destino resaltadas, más el contexto completo.
 */
export function NotableMoveCard({
  move,
  from,
  to,
}: {
  move: NotableMoveCardData
  from: string
  to: string
}) {
  const meta = CLASSIFICATIONS[move.classification as ClassificationKey]
  const player = move.color === "white" ? move.game.white : move.game.black
  const context = move.game.tournament?.name ?? move.game.event ?? null

  return (
    <article className="overflow-hidden rounded-[10px] border border-line bg-bg2 transition-colors hover:border-accent/40">
      <Link href={`/partidas/${move.game.id}?ply=${move.ply}`} className="block" aria-label={`Ver la partida: ${move.game.white} contra ${move.game.black}`}>
        <Board fen={move.fenBefore} lastMove={{ from, to }} className="!rounded-none !border-0" />
      </Link>
      <div className="p-3.5">
        <div className="flex items-center justify-between gap-2">
          <p className="flex min-w-0 items-center gap-1.5 font-mono text-[14px] font-semibold text-tx1">
            <ClassificationBadge classification={move.classification as ClassificationKey} size="sm" />
            <span className="min-w-0 truncate">
              <span className="text-tx3">{move.moveNumber}</span>
              {move.color === "black" ? "…" : "."} {move.san}
              {move.evalText ? <span className="ml-2 text-[11.5px] font-normal text-tx3">{move.evalText}</span> : null}
            </span>
          </p>
          <span
            className="shrink-0 rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold"
            title={`${meta.label} — ${meta.description}`}
            style={{ backgroundColor: `${meta.color}1E`, color: meta.color }}
          >
            {meta.label}
          </span>
        </div>
        <p className="mt-1 text-[12.5px] text-tx2">
          {player} <span className="text-tx3">· {move.color === "white" ? "blancas" : "negras"}</span>
        </p>
        <p className="mt-1.5 truncate text-[12px] text-tx3">
          {move.game.white} vs {move.game.black}
          {move.game.date ? <span className="ml-1.5">· {formatDate(move.game.date)}</span> : null}
        </p>
        <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[12px] text-tx3">
          {move.game.division ? <span className="font-mono">{move.game.division.shortName}</span> : null}
          {context ? <span className="truncate">· {context}</span> : null}
          {move.game.isDemo ? <DemoBadge /> : null}
        </p>
        {cleanComment(move.comment ?? "") ? (
          <p className="mt-2 line-clamp-2 border-l-2 border-line pl-2.5 text-[12px] leading-4 text-tx2">
            {cleanComment(move.comment ?? "")}
          </p>
        ) : null}
        <Link
          href={`/partidas/${move.game.id}?ply=${move.ply}`}
          className="mt-3 inline-block text-[12.5px] font-medium text-accent hover:text-accenthi"
        >
          Ver partida y navegar hasta esta jugada →
        </Link>
      </div>
    </article>
  )
}
