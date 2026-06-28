import { Chess, type PieceSymbol } from "chess.js";
import type {
  CapturedPieces,
  GameResult,
  GameState,
  Move,
  PlayerColor,
} from "./types";

/**
 * Thin, framework-agnostic wrapper around chess.js. The server will own the
 * authoritative `Chess` instance; the client uses the same helpers for instant
 * local validation/optimistic UI. Keeping all chess.js calls funneled through
 * here means the rest of the app never imports chess.js directly.
 */

/** Relative material value per piece (king omitted — it is never captured). */
const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

/** Full starting material per side, used to derive captured pieces from a FEN. */
const STARTING_COUNTS: Record<PieceSymbol, number> = {
  p: 8,
  n: 2,
  b: 2,
  r: 2,
  q: 1,
  k: 1,
};

/** Create a fresh game, or restore one from a FEN string. */
export function createGame(fen?: string): Chess {
  return fen ? new Chess(fen) : new Chess();
}

/**
 * Validate + apply a move. chess.js (v1) throws on an illegal move, so we
 * normalize that into a `null` return rather than letting it bubble up.
 */
export function makeMove(
  game: Chess,
  move: { from: string; to: string; promotion?: string }
): Move | null {
  try {
    const result = game.move({
      from: move.from,
      to: move.to,
      // Always offer a queen by default; the UI can override for under-promotion.
      promotion: (move.promotion as Move["promotion"]) ?? "q",
    });
    if (!result) return null;
    return {
      from: result.from,
      to: result.to,
      promotion: result.promotion as Move["promotion"],
      san: result.san,
      color: result.color as PlayerColor,
      piece: result.piece,
      captured: result.captured,
      moveNumber: Math.floor((game.history().length + 1) / 2),
    };
  } catch {
    return null;
  }
}

/** Is moving `from -> to` legal in the current position? (No mutation.) */
export function isLegalMove(game: Chess, from: string, to: string): boolean {
  return game
    .moves({ verbose: true })
    .some((m) => m.from === from && m.to === to);
}

/** Squares a piece on `square` may legally move to — handy for move hints. */
export function legalTargets(game: Chess, square: string): string[] {
  return game
    .moves({ square: square as never, verbose: true })
    .map((m) => m.to);
}

/** Evaluate the current terminal/non-terminal status of the game. */
export function getResult(game: Chess): GameResult {
  const turn = game.turn() as PlayerColor;

  if (game.isCheckmate()) {
    // The side to move has been mated, so the other side wins.
    const winner: PlayerColor = turn === "w" ? "b" : "w";
    return {
      isOver: true,
      winner,
      reason: "checkmate",
      label: `${winner === "w" ? "White" : "Black"} wins by checkmate`,
    };
  }

  if (game.isStalemate()) {
    return { isOver: true, winner: null, reason: "stalemate", label: "Draw — stalemate" };
  }
  if (game.isThreefoldRepetition()) {
    return {
      isOver: true,
      winner: null,
      reason: "threefold_repetition",
      label: "Draw — threefold repetition",
    };
  }
  if (game.isInsufficientMaterial()) {
    return {
      isOver: true,
      winner: null,
      reason: "insufficient_material",
      label: "Draw — insufficient material",
    };
  }
  if (game.isDraw()) {
    // chess.js groups the 50-move rule into isDraw(); report it specifically.
    return {
      isOver: true,
      winner: null,
      reason: "fifty_move_rule",
      label: "Draw — fifty-move rule",
    };
  }

  return { isOver: false, winner: null, reason: null, label: "" };
}

/** Derive captured material for both sides directly from the board. */
export function getCapturedPieces(game: Chess): CapturedPieces {
  const onBoard: Record<PlayerColor, Record<PieceSymbol, number>> = {
    w: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 },
    b: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 },
  };

  for (const row of game.board()) {
    for (const sq of row) {
      if (sq) onBoard[sq.color as PlayerColor][sq.type] += 1;
    }
  }

  const missing = (color: PlayerColor): PieceSymbol[] => {
    const out: PieceSymbol[] = [];
    (Object.keys(STARTING_COUNTS) as PieceSymbol[]).forEach((type) => {
      const gone = STARTING_COUNTS[type] - onBoard[color][type];
      for (let i = 0; i < gone; i++) out.push(type);
    });
    return out;
  };

  // White's "captured" list = Black pieces missing from the board, and vice-versa.
  const capturedByWhite = missing("b");
  const capturedByBlack = missing("w");

  const score = (pieces: PieceSymbol[]) =>
    pieces.reduce((sum, p) => sum + PIECE_VALUES[p], 0);

  return {
    w: capturedByWhite,
    b: capturedByBlack,
    advantage: score(capturedByWhite) - score(capturedByBlack),
  };
}

/** Convert a `Chess` instance into a serializable `GameState` snapshot. */
export function toGameState(game: Chess): GameState {
  const verbose = game.history({ verbose: true });
  const history: Move[] = verbose.map((m, i) => ({
    from: m.from,
    to: m.to,
    promotion: m.promotion as Move["promotion"],
    san: m.san,
    color: m.color as PlayerColor,
    piece: m.piece,
    captured: m.captured,
    moveNumber: Math.floor(i / 2) + 1,
  }));

  return {
    fen: game.fen(),
    turn: game.turn() as PlayerColor,
    history,
    inCheck: game.isCheck(),
    captured: getCapturedPieces(game),
    result: getResult(game),
  };
}

/** Convenience: full snapshot of a brand-new game. */
export function initialGameState(): GameState {
  return toGameState(createGame());
}
