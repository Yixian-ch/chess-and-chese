"use client";

import { useCallback, useMemo, useState } from "react";
import { Chess, type Square } from "chess.js";
import Board from "./Board";
import PieceMesh from "./PieceMesh";
import { CUE } from "./palette";
import {
  BOARD,
  applyMoveToPieces,
  initialPieces,
  rankOf,
  squareToWorld,
  type ScenePiece,
} from "./chessState";

/**
 * The playable crown of the monument: board + pieces + selection state.
 * chess.js is the rules authority — clicking a piece highlights its legal
 * moves, clicking a highlighted square plays the move (local sandbox for the
 * match-start scene; the socket game lives in /room/[roomId]).
 */
export default function ChessStage() {
  const chess = useMemo(() => new Chess(), []);
  const [pieces, setPieces] = useState<ScenePiece[]>(() =>
    initialPieces(chess)
  );
  const [selected, setSelected] = useState<Square | null>(null);
  const [rippleNonce, setRippleNonce] = useState(0);
  const [turn, setTurn] = useState<"w" | "b">("w");

  const highlights = useMemo(() => {
    if (!selected) return new Set<string>();
    return new Set(
      chess.moves({ square: selected, verbose: true }).map((m) => m.to)
    );
  }, [chess, selected, turn]); // eslint-disable-line react-hooks/exhaustive-deps

  const select = useCallback((sq: Square | null) => {
    setSelected(sq);
    if (sq) setRippleNonce((n) => n + 1);
  }, []);

  const tryMove = useCallback(
    (to: Square) => {
      if (!selected) return false;
      if (!highlights.has(to)) return false;
      const move = chess.move({ from: selected, to, promotion: "q" });
      setPieces((prev) => applyMoveToPieces(prev, move));
      setTurn(chess.turn());
      setSelected(null);
      return true;
    },
    [chess, selected, highlights]
  );

  const onSquareClick = useCallback(
    (sq: Square) => {
      if (!tryMove(sq)) select(null);
    },
    [tryMove, select]
  );

  const onPieceClick = useCallback(
    (piece: ScenePiece) => {
      if (piece.color === turn) {
        select(piece.square === selected ? null : piece.square);
      } else {
        // clicking an enemy piece on a highlighted square captures it
        tryMove(piece.square);
      }
    },
    [turn, selected, select, tryMove]
  );

  return (
    <group>
      <Board
        highlights={highlights}
        selected={selected}
        rippleNonce={rippleNonce}
        onSquareClick={onSquareClick}
      />
      {pieces.map((p) => {
        const [x, z] = squareToWorld(p.square);
        return (
          <PieceMesh
            key={p.id}
            type={p.type}
            color={p.color}
            target={[x, BOARD.surfaceY, z]}
            interactive={p.color === turn}
            selected={selected === p.square}
            entranceDelay={CUE.pieces + (8 - rankOf(p.square)) * 0.07}
            onClick={() => onPieceClick(p)}
          />
        );
      })}
    </group>
  );
}
