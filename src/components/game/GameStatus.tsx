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
        tone === "check" && "ring-1 ring-coral/40",
        tone === "win" && "ring-1 ring-accent/40",
        tone === "turn" && "ring-1 ring-holo/20",
        className
      )}
    >
      <StatusDot tone={tone} />
      <div className="min-w-0 flex-1">
        {/* The live-turn headline speaks in the monument holo screen's voice —
            same face and cyan glow as the "MATCH START" panel in the scene. */}
        <p
          className={cn(
            "truncate text-sm",
            tone === "turn" && "holo-text",
            tone === "check" && "font-display uppercase tracking-[0.12em] text-coral-bright",
            tone === "win" && "font-display uppercase tracking-[0.12em] text-accent-glow",
            tone === "draw" && "font-display uppercase tracking-[0.12em] text-sand-300"
          )}
        >
          {headline}
        </p>
        {!result.isOver && (
          <p className="truncate text-xs text-sand-500">
            {state.history.length === 0
              ? "Make the first move to begin"
              : `Move ${Math.floor(state.history.length / 2) + 1}`}
          </p>
        )}
      </div>

      {!result.isOver && (
        <span
          className={cn(
            "rounded-md px-2 py-1 font-display text-[10px] uppercase tracking-[0.15em]",
            turn === "w"
              ? "bg-sand-100 text-ink-950"
              : "bg-ink-950 text-sand-300 ring-1 ring-sand-200/10"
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
      ? "bg-accent"
      : tone === "check"
        ? "bg-coral"
        : tone === "draw"
          ? "bg-sand-400"
          : "bg-holo";
  return (
    <span className="relative flex h-2.5 w-2.5 shrink-0">
      {tone === "turn" && (
        <span className={cn("absolute inline-flex h-full w-full animate-ping rounded-full opacity-60", color)} />
      )}
      <span className={cn("relative inline-flex h-2.5 w-2.5 rounded-full", color)} />
    </span>
  );
}
