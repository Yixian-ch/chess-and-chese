"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { OrthographicCamera } from "@react-three/drei";
import { useLayoutEffect } from "react";
import type { OrthographicCamera as OrthoCam } from "three";
import { Chess, type Square } from "chess.js";
import { Assembled, ReducedMotionContext } from "./assembly";
import Board from "./Board";
import PieceMesh from "./PieceMesh";
import Stars from "./Stars";
import { palette } from "./palette";
import {
  BOARD,
  initialPieces,
  rankOf,
  reconcilePieces,
  squareToWorld,
  type PieceColor,
  type ScenePiece,
} from "./chessState";
import { audio } from "@/lib/audio/engine";
import type { PromotionPiece } from "@/lib/chess/types";
import { cn } from "@/lib/utils/cn";

/** Entrance cues for the in-game view — much brisker than the landing scene. */
const GAME_CUE = {
  island: 0.05,
  board: 0.3,
  pieces: 0.9,
};

export interface GameBoard3DProps {
  /** Authoritative position (server-synced, or optimistic after our move). */
  fen: string;
  /** Which side sits at the bottom of the view. */
  orientation: PieceColor;
  /** This client's seat; null when spectating. */
  myColor: PieceColor | null;
  /** Locks all interaction (game over / not our turn / offline / spectator). */
  disabled: boolean;
  /**
   * Attempt a move. Returns true when accepted (the optimistic fen update
   * animates the piece), false to leave the position untouched. `promotion`
   * is set when the player picked a piece from the promotion overlay.
   */
  onMove: (from: Square, to: Square, promotion?: PromotionPiece) => boolean;
  reducedMotion?: boolean;
  className?: string;
}

/**
 * The monument's plaza as the live game board: the same paving stones and
 * piece sculptures as the landing scene, driven by the server's FEN instead of
 * a local sandbox. Click (or tap) a piece to raise it and light its legal
 * squares; click a lit square to play the move.
 */
export default function GameBoard3D({
  fen,
  orientation,
  myColor,
  disabled,
  onMove,
  reducedMotion = false,
  className,
}: GameBoard3DProps) {
  // Browsers gate audio behind a user gesture; the first click/tap anywhere
  // unlocks the context and fades the ambient score in.
  useEffect(() => {
    const unlock = () => audio.unlock();
    window.addEventListener("pointerdown", unlock, { once: true });
    return () => window.removeEventListener("pointerdown", unlock);
  }, []);

  // A pawn reaching the last rank parks here until the player picks a piece
  // from the overlay; only then does the move go out. Any position change or
  // lock while the picker is open (server sync, timeout) discards it — the
  // choice would be based on a stale board.
  const [promotion, setPromotion] = useState<{
    from: Square;
    to: Square;
  } | null>(null);
  useEffect(() => {
    setPromotion(null);
  }, [fen, disabled]);

  return (
    <div
      className={cn(
        "no-touch-callout relative aspect-square w-full select-none",
        className
      )}
    >
      <Canvas
        flat
        shadows
        dpr={[1, 2]}
        gl={{ alpha: true, antialias: true }}
        style={{ background: "transparent" }}
      >
        <ReducedMotionContext.Provider value={reducedMotion}>
          <GameRig orientation={orientation} />

          {/* same pastel three-point light as the landing monument */}
          <ambientLight intensity={0.34} color="#CDBCE8" />
          <hemisphereLight args={[palette.lavender, palette.coral, 0.5]} />
          <directionalLight
            position={[9, 13, 7]}
            intensity={1.1}
            color="#FFF3E0"
            castShadow
            shadow-mapSize={[2048, 2048]}
            shadow-camera-left={-8}
            shadow-camera-right={8}
            shadow-camera-top={8}
            shadow-camera-bottom={-8}
            shadow-bias={-0.0004}
          />
          <directionalLight
            position={[-9, 6, -5]}
            intensity={0.35}
            color={palette.aqua}
          />

          <Stars />
          <Island />
          <GameStage
            fen={fen}
            myColor={myColor}
            disabled={disabled}
            onMove={onMove}
            onPromotion={(from, to) => setPromotion({ from, to })}
          />
        </ReducedMotionContext.Provider>
      </Canvas>

      {promotion && (
        <PromotionPicker
          color={myColor ?? "w"}
          onPick={(piece) => {
            const p = promotion;
            setPromotion(null);
            onMove(p.from, p.to, piece);
          }}
          onCancel={() => setPromotion(null)}
        />
      )}
    </div>
  );
}

const PROMOTION_CHOICES: {
  piece: PromotionPiece;
  glyph: Record<PieceColor, string>;
  label: string;
}[] = [
  { piece: "q", glyph: { w: "♕", b: "♛" }, label: "Queen" },
  { piece: "r", glyph: { w: "♖", b: "♜" }, label: "Rook" },
  { piece: "b", glyph: { w: "♗", b: "♝" }, label: "Bishop" },
  { piece: "n", glyph: { w: "♘", b: "♞" }, label: "Knight" },
];

/**
 * DOM overlay asking which piece the pawn becomes. Queen sits first (the
 * near-universal choice); clicking the backdrop cancels the whole move so a
 * mis-click never silently auto-queens.
 */
function PromotionPicker({
  color,
  onPick,
  onCancel,
}: {
  color: PieceColor;
  onPick: (piece: PromotionPiece) => void;
  onCancel: () => void;
}) {
  return (
    <div
      className="absolute inset-0 z-20 flex items-center justify-center bg-ink-950/55 backdrop-blur-sm"
      onClick={onCancel}
    >
      <div
        className="glass flex flex-col items-center gap-3 px-5 py-4"
        onClick={(e) => e.stopPropagation()}
      >
        <span className="font-display text-[11px] uppercase tracking-[0.22em] text-sand-400">
          Promote to
        </span>
        <div className="flex gap-2">
          {PROMOTION_CHOICES.map((c) => (
            <button
              key={c.piece}
              onClick={() => onPick(c.piece)}
              className="glass flex h-16 w-14 flex-col items-center justify-center gap-0.5 transition-all hover:bg-accent/20 active:scale-95"
            >
              <span className="text-2xl leading-none">{c.glyph[color]}</span>
              <span className="text-[10px] font-semibold uppercase tracking-wide text-sand-400">
                {c.label}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Traditional player rig: the camera sits behind your own back rank, looking
 * straight up the board at a 45° tilt — files run left-right, your army at the
 * bottom, exactly like sitting at a physical board. For Black it swings to the
 * opposite side.
 */
function GameRig({ orientation }: { orientation: PieceColor }) {
  const camera = useRef<OrthoCam>(null);
  const size = useThree((s) => s.size);

  useLayoutEffect(() => {
    const cam = camera.current;
    if (!cam) return;
    const side = orientation === "w" ? 1 : -1;
    cam.position.set(0, 40, 40 * side);
    cam.lookAt(0, BOARD.tileY - 0.7, 0);
    // Head-on, the plaza spans ~8.4 units wide / ~6 deep after foreshortening.
    cam.zoom = Math.min(size.width, size.height) / 10.2;
    cam.updateProjectionMatrix();
  }, [size, orientation]);

  return <OrthographicCamera ref={camera} makeDefault near={-100} far={300} />;
}

/**
 * The floating stone island the board rests on — a small inverted ziggurat
 * with a gold seam, standing in for the full monument.
 */
function Island() {
  const tileBottom = BOARD.tileY - BOARD.tileHeight / 2;
  return (
    <Assembled delay={GAME_CUE.island} duration={1.1} from={{ y: -7 }}>
      <mesh position={[0, tileBottom - 0.36, 0]} receiveShadow castShadow>
        <boxGeometry args={[8.35, 0.72, 8.35]} />
        <meshStandardMaterial color={palette.lavenderDeep} roughness={0.9} />
      </mesh>
      {/* gold seam between paving and stone, echoing the monument's trims */}
      <mesh position={[0, tileBottom - 0.01, 0]}>
        <boxGeometry args={[8.43, 0.05, 8.43]} />
        <meshStandardMaterial
          color={palette.gold}
          emissive={palette.gold}
          emissiveIntensity={0.55}
          roughness={0.4}
          metalness={0.3}
        />
      </mesh>
      <mesh position={[0, tileBottom - 1.18, 0]} castShadow>
        <boxGeometry args={[7.0, 0.92, 7.0]} />
        <meshStandardMaterial color={palette.tealDeep} roughness={0.9} />
      </mesh>
      <mesh position={[0, tileBottom - 2.0, 0]} castShadow>
        <boxGeometry args={[5.4, 0.72, 5.4]} />
        <meshStandardMaterial color={palette.indigoDeep} roughness={0.9} />
      </mesh>
    </Assembled>
  );
}

/**
 * Board + pieces + selection, driven entirely by the fen prop. A local
 * chess.js instance provides legal-move hints; the actual move goes through
 * onMove (optimistic + socket), and every fen change — ours or the server's —
 * is reconciled into the piece list so meshes glide to their new squares.
 */
function GameStage({
  fen,
  myColor,
  disabled,
  onMove,
  onPromotion,
}: {
  fen: string;
  myColor: PieceColor | null;
  disabled: boolean;
  onMove: (from: Square, to: Square, promotion?: PromotionPiece) => boolean;
  /** A promotion move needs a piece choice first — open the overlay. */
  onPromotion: (from: Square, to: Square) => void;
}) {
  const chess = useMemo(() => new Chess(fen), [fen]);
  const [pieces, setPieces] = useState<ScenePiece[]>(() =>
    initialPieces(chess)
  );
  const [selected, setSelected] = useState<Square | null>(null);
  const [rippleNonce, setRippleNonce] = useState(0);

  // Adopt every new authoritative position (optimistic local or server sync).
  useEffect(() => {
    setPieces((prev) => reconcilePieces(prev, chess));
  }, [chess]);

  // One sound per position change, ours or the opponent's: a shrinking piece
  // count is a capture, an equal one a quiet move, a growing one a board
  // reset (rematch) — silent. Keyed on the fen string so StrictMode re-runs
  // and no-op resyncs stay silent too.
  const lastPosition = useRef<{ fen: string; count: number } | null>(null);
  useEffect(() => {
    let count = 0;
    for (const row of chess.board()) {
      for (const cell of row) if (cell) count++;
    }
    const prev = lastPosition.current;
    lastPosition.current = { fen, count };
    if (!prev || prev.fen === fen) return;
    if (count < prev.count) audio.capture();
    else if (count === prev.count) audio.move();
  }, [fen, chess]);

  // Any position change or lock invalidates the current selection.
  useEffect(() => {
    setSelected(null);
  }, [fen, disabled]);

  const highlights = useMemo(() => {
    if (!selected || disabled) return new Set<string>();
    return new Set(
      chess.moves({ square: selected, verbose: true }).map((m) => m.to)
    );
  }, [chess, selected, disabled]);

  const select = useCallback((sq: Square | null) => {
    setSelected(sq);
    if (sq) {
      setRippleNonce((n) => n + 1);
      audio.select();
    }
  }, []);

  const tryMove = useCallback(
    (to: Square) => {
      if (!selected || !highlights.has(to)) return false;
      // A pawn reaching the last rank must not auto-queen: park the move and
      // let the overlay ask which piece it becomes.
      const isPromotion = chess
        .moves({ square: selected, verbose: true })
        .some((m) => m.to === to && m.promotion);
      if (isPromotion) {
        onPromotion(selected, to);
        setSelected(null);
        return true;
      }
      const accepted = onMove(selected, to);
      if (accepted) setSelected(null);
      return accepted;
    },
    [selected, highlights, chess, onMove, onPromotion]
  );

  const onSquareClick = useCallback(
    (sq: Square) => {
      if (!tryMove(sq)) select(null);
    },
    [tryMove, select]
  );

  const onPieceClick = useCallback(
    (piece: ScenePiece) => {
      if (!disabled && piece.color === myColor) {
        select(piece.square === selected ? null : piece.square);
      } else {
        // clicking an enemy piece on a lit square captures it
        tryMove(piece.square);
      }
    },
    [disabled, myColor, selected, select, tryMove]
  );

  return (
    <group>
      <Board
        highlights={highlights}
        selected={selected}
        rippleNonce={rippleNonce}
        onSquareClick={onSquareClick}
        entranceDelay={GAME_CUE.board}
      />
      {pieces.map((p) => {
        const [x, z] = squareToWorld(p.square);
        return (
          <PieceMesh
            key={p.id}
            type={p.type}
            color={p.color}
            target={[x, BOARD.surfaceY, z]}
            interactive={!disabled && p.color === myColor}
            selected={selected === p.square}
            entranceDelay={GAME_CUE.pieces + (8 - rankOf(p.square)) * 0.05}
            onClick={() => onPieceClick(p)}
          />
        );
      })}
    </group>
  );
}
