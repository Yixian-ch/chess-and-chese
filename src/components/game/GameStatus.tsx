"use client";

import type { GameState, PlayerColor } from "@/lib/chess/types";
import { cn } from "@/lib/utils/cn";

interface GameStatusProps {
  state: GameState;
  /** Board orientation owner — used to phrase "Your move" vs "Opponent's move". */
  youAre?: PlayerColor;
  className?: string;
}

/**
 * Compact status banner: shows whose turn it is, check warnings, and the final
 * result. Designed to sit under the board on mobile and in the sidebar on desktop.
 */
export default function GameStatus({ state, youAre, className }: GameStatusProps) {
  const { turn, inCheck, result } = state;

  const tone = result.isOver
    ? result.winner
      ? "win"
      : "draw"
    : inCheck
      ? "check"
      : "turn";

  const headline = result.isOver
    ? result.label
    : inCheck
      ? `${turn === "w" ? "White" : "Black"} is in check`
      : turnLabel(turn, youAre);

  return (
    <div
      className={cn(
        "glass flex items-center gap-3 px-4 py-3 transition-colors",
        tone === "check" && "ring-1 ring-rose-500/40",
        tone === "win" && "ring-1 ring-emerald-500/40",
        className
      )}
    >
      <StatusDot tone={tone} />
      <div className="min-w-0 flex-1">
        <p
          className={cn(
            "truncate text-sm font-semibold",
            tone === "check" && "text-rose-300",
            tone === "win" && "text-emerald-300",
            tone === "draw" && "text-slate-200",
            tone === "turn" && "text-slate-100"
          )}
        >
          {headline}
        </p>
        {!result.isOver && (
          <p className="truncate text-xs text-slate-500">
            {state.history.length === 0
              ? "Make the first move to begin"
              : `Move ${Math.floor(state.history.length / 2) + 1}`}
          </p>
        )}
      </div>

      {!result.isOver && (
        <span
          className={cn(
            "rounded-md px-2 py-1 text-[10px] font-bold uppercase tracking-wider",
            turn === "w" ? "bg-slate-100 text-ink-900" : "bg-ink-900 text-slate-300 ring-1 ring-white/10"
          )}
        >
          {turn === "w" ? "White" : "Black"} to move
        </span>
      )}
    </div>
  );
}

function turnLabel(turn: PlayerColor, youAre?: PlayerColor) {
  if (!youAre) return `${turn === "w" ? "White" : "Black"} to move`;
  return turn === youAre ? "Your move" : "Opponent's move";
}

function StatusDot({ tone }: { tone: "win" | "draw" | "check" | "turn" }) {
  const color =
    tone === "win"
      ? "bg-emerald-400"
      : tone === "check"
        ? "bg-rose-400"
        : tone === "draw"
          ? "bg-slate-400"
          : "bg-accent-glow";
  return (
    <span className="relative flex h-2.5 w-2.5 shrink-0">
      {tone === "turn" && (
        <span className={cn("absolute inline-flex h-full w-full animate-pulse-ring rounded-full", color)} />
      )}
      <span className={cn("relative inline-flex h-2.5 w-2.5 rounded-full", color)} />
    </span>
  );
}
