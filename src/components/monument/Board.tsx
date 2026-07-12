"use client";

import { useContext, useMemo, useRef } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { easing } from "maath";
import {
  Color,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
} from "three";
import type { Square } from "chess.js";
import { ReducedMotionContext, clamp01, easeOutBack } from "./assembly";
import { CUE, palette } from "./palette";
import {
  BOARD,
  fileOf,
  isDarkSquare,
  rankOf,
  squareToWorld,
} from "./chessState";

const FILES = "abcdefgh";
const ALL_SQUARES: Square[] = [];
for (let r = 1; r <= 8; r++) {
  for (let f = 0; f < 8; f++) {
    ALL_SQUARES.push(`${FILES[f]}${r}` as Square);
  }
}

const GOLD = new Color(palette.gold);
const CYAN = new Color(palette.cyanGlow);
const BLACK = new Color("#000000");

interface BoardProps {
  /** squares the selected piece may move to */
  highlights: Set<string>;
  selected: Square | null;
  /** bumped on every new selection — retriggers the ripple rings */
  rippleNonce: number;
  onSquareClick: (sq: Square) => void;
  /** when the entrance wave starts; the landing scene waits for the towers */
  entranceDelay?: number;
}

/**
 * The 8×8 board as 64 physical paving stones. Each stone owns its material so
 * highlight glows are per-square; a single useFrame drives the entrance wave
 * and the raised "valid move" state for all of them.
 */
export default function Board({
  highlights,
  selected,
  rippleNonce,
  onSquareClick,
  entranceDelay = CUE.board,
}: BoardProps) {
  const reduced = useContext(ReducedMotionContext);
  const tiles = useRef<(Mesh | null)[]>([]);
  const settled = useRef(false);

  const squares = useMemo(
    () =>
      ALL_SQUARES.map((sq) => {
        const [x, z] = squareToWorld(sq);
        return {
          sq,
          x,
          z,
          dark: isDarkSquare(sq),
          // entrance wave sweeps diagonally from a1
          delay: entranceDelay + (fileOf(sq) + rankOf(sq) - 1) * 0.045,
          // hand-laid paving: each stone sits a hair off its neighbors
          jitter: (Math.random() - 0.5) * 0.024,
          material: new MeshStandardMaterial({
            color: isDarkSquare(sq) ? palette.boardDark : palette.boardLight,
            roughness: 0.85,
            metalness: 0.04,
            emissive: BLACK.clone(),
            emissiveIntensity: 0,
          }),
        };
      }),
    [entranceDelay]
  );

  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    let allSettled = true;
    for (let i = 0; i < squares.length; i++) {
      const tile = tiles.current[i];
      if (!tile) continue;
      const s = squares[i];
      const baseY = BOARD.tileY + s.jitter;

      const p = reduced ? 1 : clamp01((t - s.delay) / 0.8);
      if (p < 1) {
        allSettled = false;
        // stones fall from above and snap into the grid
        tile.position.y = baseY + (1 - easeOutBack(p)) * 2.6;
        continue;
      }

      const isTarget = highlights.has(s.sq);
      const isSelected = selected === s.sq;
      easing.damp(
        tile.position,
        "y",
        baseY + (isTarget ? 0.14 : 0),
        0.12,
        dt
      );
      const mat = s.material;
      if (isTarget || isSelected) {
        mat.emissive.copy(isSelected ? CYAN : GOLD);
        easing.damp(mat, "emissiveIntensity", isSelected ? 0.6 : 0.55, 0.12, dt);
      } else {
        easing.damp(mat, "emissiveIntensity", 0, 0.2, dt);
      }
    }
    if (allSettled) settled.current = true;
  });

  return (
    <group>
      {squares.map((s, i) => (
        <mesh
          key={s.sq}
          ref={(m) => {
            tiles.current[i] = m;
          }}
          position={[s.x, BOARD.tileY + 2.6, s.z]}
          material={s.material}
          receiveShadow
          castShadow
          onClick={(e: ThreeEvent<MouseEvent>) => {
            e.stopPropagation();
            onSquareClick(s.sq);
          }}
        >
          <boxGeometry
            args={[BOARD.tileSize, BOARD.tileHeight, BOARD.tileSize]}
          />
        </mesh>
      ))}
      <Ripples highlights={highlights} nonce={rippleNonce} />
    </group>
  );
}

/**
 * Expanding golden rings that bloom once on each newly highlighted square.
 * Keyed by selection nonce so re-selecting retriggers the effect.
 */
function Ripples({
  highlights,
  nonce,
}: {
  highlights: Set<string>;
  nonce: number;
}) {
  const squares = useMemo(() => Array.from(highlights), [highlights]);
  return (
    <group>
      {squares.map((sq) => (
        <RippleRing key={`${nonce}-${sq}`} square={sq as Square} />
      ))}
    </group>
  );
}

const RIPPLE_LIFE = 0.9;

function RippleRing({ square }: { square: Square }) {
  const mesh = useRef<Mesh>(null);
  const born = useRef<number | null>(null);
  const [x, z] = squareToWorld(square);

  const material = useMemo(
    () =>
      new MeshBasicMaterial({
        color: palette.goldBright,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        side: DoubleSide,
      }),
    []
  );

  useFrame(({ clock }) => {
    const m = mesh.current;
    if (!m) return;
    if (born.current === null) born.current = clock.elapsedTime;
    const p = clamp01((clock.elapsedTime - born.current) / RIPPLE_LIFE);
    const e = 1 - Math.pow(1 - p, 2);
    m.scale.setScalar(0.4 + e * 1.35);
    material.opacity = 0.9 * (1 - e);
    m.visible = p < 1;
  });

  return (
    <mesh
      ref={mesh}
      position={[x, BOARD.surfaceY + 0.02, z]}
      rotation={[-Math.PI / 2, 0, 0]}
      material={material}
    >
      <ringGeometry args={[0.34, 0.42, 48]} />
    </mesh>
  );
}
