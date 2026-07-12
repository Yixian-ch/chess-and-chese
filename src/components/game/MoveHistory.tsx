"use client";

import { useEffect, useRef } from "react";
import type { Move } from "@/lib/chess/types";
import { cn } from "@/lib/utils/cn";

interface MoveHistoryProps {
  history: Move[];
  className?: string;
}

/**
 * Renders moves in paired rows (White | Black) grouped by full-move number,
 * SAN style. Auto-scrolls to the latest move as the game progresses.
 */
export default function MoveHistory({ history, className }: MoveHistoryProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [history.length]);

  // Group into [whiteMove, blackMove?] pairs.
  const rows: { no: number; white?: Move; black?: Move }[] = [];
  history.forEach((move, i) => {
    if (i % 2 === 0) {
      rows.push({ no: i / 2 + 1, white: move });
    } else {
      rows[rows.length - 1].black = move;
    }
  });

  const lastIndex = history.length - 1;

  return (
    <div className={cn("glass flex min-h-0 flex-col", className)}>
      <div className="flex items-center justify-between border-b border-sand-200/10 px-4 py-3">
        <h3 className="font-display text-sm uppercase tracking-[0.18em] text-sand-200">
          Move history
        </h3>
        <span className="text-xs text-sand-500">{history.length} ply</span>
      </div>

      <div ref={scrollRef} className="scroll-slim min-h-0 flex-1 overflow-y-auto px-2 py-2">
        {rows.length === 0 ? (
          <p className="px-2 py-6 text-center text-sm text-sand-500">
            No moves yet — White to start.
          </p>
        ) : (
          <ol className="space-y-0.5">
            {rows.map((row) => (
              <li
                key={row.no}
                className="grid grid-cols-[2rem_1fr_1fr] items-center gap-1 rounded-lg px-2 py-1 text-sm"
              >
                <span className="text-xs font-medium text-sand-500">{row.no}.</span>
                <MoveCell move={row.white} isLatest={row.white && history.indexOf(row.white) === lastIndex} />
                <MoveCell move={row.black} isLatest={row.black != null && history.indexOf(row.black) === lastIndex} />
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}

function MoveCell({ move, isLatest }: { move?: Move; isLatest?: boolean }) {
  if (!move) return <span className="text-sand-600">—</span>;
  return (
    <span
      className={cn(
        "rounded-md px-2 py-0.5 font-mono text-[13px] transition-colors",
        isLatest
          ? "bg-accent/20 font-semibold text-accent-glow"
          : "text-sand-200 hover:bg-sand-100/5"
      )}
    >
      {move.san ?? `${move.from}${move.to}`}
    </span>
  );
}
