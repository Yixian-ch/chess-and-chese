import { Chess, type Move, type Square } from "chess.js";

export type PieceType = "p" | "n" | "b" | "r" | "q" | "k";
export type PieceColor = "w" | "b";

export interface ScenePiece {
  id: string;
  type: PieceType;
  color: PieceColor;
  square: Square;
}

/** Board geometry constants shared by tiles, pieces and ripples. */
export const BOARD = {
  /** y of the paving-stone top surface (where pieces stand) */
  surfaceY: 4.32,
  /** y-center of a paving stone */
  tileY: 4.18,
  tileHeight: 0.28,
  tileSize: 0.94,
};

export function fileOf(sq: Square): number {
  return sq.charCodeAt(0) - 97; // a → 0
}
export function rankOf(sq: Square): number {
  return Number(sq[1]); // 1..8
}

/**
 * Square → world XZ. White's first rank faces the camera (+z), so the two
 * armies read immediately from the isometric angle.
 */
export function squareToWorld(sq: Square): [number, number] {
  return [fileOf(sq) - 3.5, 4.5 - rankOf(sq)];
}

export function isDarkSquare(sq: Square): boolean {
  return (fileOf(sq) + rankOf(sq)) % 2 === 1;
}

export function initialPieces(chess: Chess): ScenePiece[] {
  const pieces: ScenePiece[] = [];
  for (const row of chess.board()) {
    for (const cell of row) {
      if (cell) {
        pieces.push({
          id: `${cell.color}${cell.type}-${cell.square}`,
          type: cell.type,
          color: cell.color,
          square: cell.square,
        });
      }
    }
  }
  return pieces;
}

/** Distance between two squares in king-moves — the tie-breaker for matching. */
function squareDistance(a: Square, b: Square): number {
  return Math.max(
    Math.abs(fileOf(a) - fileOf(b)),
    Math.abs(rankOf(a) - rankOf(b))
  );
}

let reconcileId = 0;

/**
 * Diffs the previous scene pieces against an authoritative position and keeps
 * piece identities stable wherever a plausible match exists, so meshes glide
 * to their new squares instead of remounting. Works from positions alone (no
 * move object needed), which is exactly what a server FEN sync gives us:
 *   1. a piece still on its square keeps its id;
 *   2. a moved piece matches the nearest free piece of its color+type
 *      (covers normal moves and both castling pieces);
 *   3. a leftover new piece adopts a vanished same-color pawn (promotion);
 *   4. anything else is genuinely new; unmatched old pieces were captured.
 */
export function reconcilePieces(
  prev: ScenePiece[],
  chess: Chess
): ScenePiece[] {
  const cells: { square: Square; type: PieceType; color: PieceColor }[] = [];
  for (const row of chess.board()) {
    for (const cell of row) {
      if (cell) {
        cells.push({ square: cell.square, type: cell.type, color: cell.color });
      }
    }
  }

  const used = new Set<string>();
  const out: (ScenePiece | null)[] = new Array(cells.length).fill(null);
  const prevAt = new Map(prev.map((p) => [p.square, p]));

  cells.forEach((c, i) => {
    const p = prevAt.get(c.square);
    if (p && p.type === c.type && p.color === c.color && !used.has(p.id)) {
      out[i] = p;
      used.add(p.id);
    }
  });

  cells.forEach((c, i) => {
    if (out[i]) return;
    let best: ScenePiece | null = null;
    let bestD = Infinity;
    for (const p of prev) {
      if (used.has(p.id) || p.color !== c.color || p.type !== c.type) continue;
      const d = squareDistance(p.square, c.square);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    if (best) {
      out[i] = { ...best, square: c.square };
      used.add(best.id);
    }
  });

  cells.forEach((c, i) => {
    if (out[i]) return;
    const pawn = prev.find(
      (p) => !used.has(p.id) && p.color === c.color && p.type === "p"
    );
    if (pawn) {
      out[i] = { ...pawn, square: c.square, type: c.type };
      used.add(pawn.id);
    }
  });

  return out.map(
    (p, i) => p ?? { id: `rc-${reconcileId++}`, ...cells[i] }
  );
}

/**
 * Applies a verbose chess.js move to the scene-piece list while keeping piece
 * identities stable (so meshes glide instead of remounting). Handles capture,
 * en passant, castling and promotion.
 */
export function applyMoveToPieces(
  pieces: ScenePiece[],
  move: Move
): ScenePiece[] {
  let capturedSquare: Square | null = move.captured ? move.to : null;
  if (move.flags.includes("e")) {
    // en passant: the captured pawn sits beside the destination
    capturedSquare = (move.to[0] + move.from[1]) as Square;
  }

  let rookFrom: Square | null = null;
  let rookTo: Square | null = null;
  if (move.flags.includes("k")) {
    rookFrom = ("h" + move.from[1]) as Square;
    rookTo = ("f" + move.from[1]) as Square;
  } else if (move.flags.includes("q")) {
    rookFrom = ("a" + move.from[1]) as Square;
    rookTo = ("d" + move.from[1]) as Square;
  }

  return pieces
    .filter((p) => !(capturedSquare && p.square === capturedSquare && p.color !== move.color))
    .map((p) => {
      if (p.square === move.from && p.color === move.color) {
        return {
          ...p,
          square: move.to,
          type: (move.promotion as PieceType) ?? p.type,
        };
      }
      if (rookFrom && p.square === rookFrom && p.color === move.color) {
        return { ...p, square: rookTo as Square };
      }
      return p;
    });
}
