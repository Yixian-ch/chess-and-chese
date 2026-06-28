"use client";

import { useEffect, useRef, useState } from "react";
import { Chessboard } from "react-chessboard";
import type { Square } from "chess.js";
import type { PlayerColor } from "@/lib/chess/types";
import { cn } from "@/lib/utils/cn";

export interface ChessBoardProps {
  /** Current position as a FEN string. */
  position: string;
  /**
   * Called when a piece is dropped. Return `true` if the move was accepted
   * (react-chessboard keeps the piece on the target square) or `false` to snap
   * it back. This is exactly the contract react-chessboard expects.
   */
  onPieceDrop: (source: Square, target: Square) => boolean;
  /** Which side sits at the bottom of the board. */
  orientation?: PlayerColor;
  /** When true, pieces can't be dragged (spectating / game over / not your turn). */
  disabled?: boolean;
  /**
   * Per-square style overrides (e.g. highlight the checked king or last move).
   * Matches react-chessboard's `customSquareStyles` shape.
   */
  highlightSquares?: Record<string, Record<string, string | number>>;
  className?: string;
}

/**
 * Responsive wrapper around react-chessboard. react-chessboard needs an explicit
 * pixel `boardWidth`, so we measure the container with a ResizeObserver and feed
 * it back in — this keeps the board crisp and perfectly square on any viewport,
 * from a 320px phone to a wide desktop column.
 */
export default function ChessBoard({
  position,
  onPieceDrop,
  orientation = "w",
  disabled = false,
  highlightSquares,
  className,
}: ChessBoardProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [boardWidth, setBoardWidth] = useState(360);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        // Round to whole pixels to avoid sub-pixel shimmer on resize.
        setBoardWidth(Math.floor(entry.contentRect.width));
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={containerRef}
      className={cn(
        "no-touch-callout relative aspect-square w-full select-none",
        className
      )}
    >
      <Chessboard
        position={position}
        onPieceDrop={(source, target) =>
          disabled ? false : onPieceDrop(source as Square, target as Square)
        }
        boardOrientation={orientation === "w" ? "white" : "black"}
        boardWidth={boardWidth}
        arePiecesDraggable={!disabled}
        animationDuration={200}
        customBoardStyle={{
          borderRadius: "16px",
          boxShadow:
            "0 24px 60px -20px rgba(0,0,0,0.7), inset 0 1px 0 0 rgba(255,255,255,0.06)",
          overflow: "hidden",
        }}
        customDarkSquareStyle={{ backgroundColor: "#5b6b94" }}
        customLightSquareStyle={{ backgroundColor: "#e9eef6" }}
        customDropSquareStyle={{
          boxShadow: "inset 0 0 0 4px rgba(129,140,248,0.85)",
        }}
        customSquareStyles={highlightSquares}
      />

      {/* Subtle locked-state overlay so it's obvious when the board is read-only */}
      {disabled && (
        <div className="pointer-events-none absolute inset-0 rounded-2xl bg-ink-950/10" />
      )}
    </div>
  );
}
