import type { Square, PieceSymbol } from "chess.js";

/** Single-letter color used by chess.js: white / black. */
export type PlayerColor = "w" | "b";

export type PromotionPiece = "q" | "r" | "b" | "n";

/**
 * A normalized move. `from`/`to` are required to make a move; the remaining
 * fields are populated by the engine after the move is applied (useful for
 * history rendering and, later, broadcasting over the socket).
 */
export interface Move {
  from: Square;
  to: Square;
  promotion?: PromotionPiece;
  /** Standard Algebraic Notation, e.g. "Nf3", "exd5", "O-O". */
  san?: string;
  color?: PlayerColor;
  piece?: PieceSymbol;
  captured?: PieceSymbol;
  /** Full-move number this move belongs to (1-based). */
  moveNumber?: number;
}

export type GameOverReason =
  | "checkmate"
  | "stalemate"
  | "threefold_repetition"
  | "insufficient_material"
  | "fifty_move_rule"
  | "draw"
  | "resignation"
  | "timeout"
  | "abandoned";

/**
 * Outcome of a game. `winner` is `null` for a draw; the whole object is only
 * meaningful when `isOver` is true (otherwise it represents the live state).
 */
export interface GameResult {
  isOver: boolean;
  winner: PlayerColor | null;
  reason: GameOverReason | null;
  /** Human-readable summary, e.g. "White wins by checkmate". */
  label: string;
}

/**
 * Material that has been captured. `w` holds the (black) pieces White has taken,
 * `b` holds the (white) pieces Black has taken. `advantage` is the centipawn-ish
 * material delta from White's perspective (positive = White ahead).
 */
export interface CapturedPieces {
  w: PieceSymbol[];
  b: PieceSymbol[];
  advantage: number;
}

/** A complete, serializable snapshot of a game — the unit we'll sync over WS. */
export interface GameState {
  fen: string;
  turn: PlayerColor;
  history: Move[];
  inCheck: boolean;
  captured: CapturedPieces;
  result: GameResult;
}

export type RoomStatus = "waiting" | "playing" | "finished";

export interface PlayerInfo {
  id: string;
  name: string;
  color: PlayerColor;
  /** Live connection status — drives the "reconnecting…" UI later. */
  connected: boolean;
  rating?: number;
  /** Country flag emoji or code, nice for the cross-border framing. */
  flag?: string;
}

export interface RoomInfo {
  id: string;
  status: RoomStatus;
  /** Seats keyed by color; either may be empty while waiting for an opponent. */
  players: Partial<Record<PlayerColor, PlayerInfo>>;
  spectators: number;
  createdAt: number;
}
