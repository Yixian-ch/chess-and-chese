"use client";

import type { PieceSymbol } from "chess.js";
import type { PlayerColor, PlayerInfo } from "@/lib/chess/types";
import { cn } from "@/lib/utils/cn";

/** Unicode glyphs for the captured-material strip. */
const GLYPH: Record<PieceSymbol, string> = {
  p: "♟",
  n: "♞",
  b: "♝",
  r: "♜",
  q: "♛",
  k: "♚",
};

interface PlayerBarProps {
  player: PlayerInfo;
  /** Pieces this player has captured. */
  captured: PieceSymbol[];
  /** Material advantage to show next to this player (e.g. +3). Omit if ≤ 0. */
  advantage?: number;
  /** Is it this player's turn right now? Drives the active glow ring. */
  isActive: boolean;
  className?: string;
}

export default function PlayerBar({
  player,
  captured,
  advantage,
  isActive,
  className,
}: PlayerBarProps) {
  const initials = player.name.slice(0, 2).toUpperCase();

  return (
    <div
      className={cn(
        "glass flex items-center gap-3 px-3 py-2.5 transition-all duration-300",
        isActive && "ring-1 ring-accent-glow/60 shadow-glow",
        className
      )}
    >
      {/* Avatar with turn indicator */}
      <div className="relative">
        <div
          className={cn(
            "flex h-11 w-11 items-center justify-center rounded-xl text-sm font-bold",
            player.color === "w"
              ? "bg-slate-100 text-ink-900"
              : "bg-ink-700 text-slate-100 ring-1 ring-white/10"
          )}
        >
          {initials}
        </div>
        {isActive && (
          <span className="absolute -right-0.5 -top-0.5 flex h-3 w-3">
            <span className="absolute inline-flex h-full w-full animate-pulse-ring rounded-full bg-accent-glow" />
            <span className="relative inline-flex h-3 w-3 rounded-full bg-accent-glow" />
          </span>
        )}
      </div>

      {/* Name + captured material */}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          {player.flag && <span className="text-base leading-none">{player.flag}</span>}
          <span className="truncate font-semibold text-slate-100">{player.name}</span>
          {player.rating != null && (
            <span className="text-xs font-medium text-slate-400">({player.rating})</span>
          )}
          {!player.connected && (
            <span className="rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-400">
              reconnecting…
            </span>
          )}
        </div>

        <div className="mt-1 flex h-4 items-center gap-0.5 text-slate-400">
          {captured.length === 0 ? (
            <span className="text-[11px] text-slate-600">no captures yet</span>
          ) : (
            captured.map((p, i) => (
              <span key={`${p}-${i}`} className="text-sm leading-none">
                {GLYPH[p]}
              </span>
            ))
          )}
          {advantage != null && advantage > 0 && (
            <span className="ml-1 text-[11px] font-semibold text-emerald-400">
              +{advantage}
            </span>
          )}
        </div>
      </div>

      {/* Color chip */}
      <span
        className={cn(
          "rounded-md px-2 py-1 text-[10px] font-bold uppercase tracking-wider",
          player.color === "w"
            ? "bg-slate-100/90 text-ink-900"
            : "bg-ink-900 text-slate-300 ring-1 ring-white/10"
        )}
      >
        {colorLabel(player.color)}
      </span>
    </div>
  );
}

function colorLabel(c: PlayerColor) {
  return c === "w" ? "White" : "Black";
}
