"use client";

import { useMemo, useRef } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { easing } from "maath";
import type { Group, Mesh, MeshStandardMaterial } from "three";
import { palette } from "./palette";
import type { PieceColor, PieceType } from "./chessState";

/**
 * Minimalist geometric piece sculptures.
 *
 * White = smooth matte light stone (high roughness, many radial segments)
 *         with warm gold emissive accents.
 * Black = low-poly faceted crystal (few segments + flatShading) with a deep
 *         violet inner glow.
 *
 * Every accent mesh sets userData.glowBase; the hover loop damps each
 * material's emissiveIntensity toward glowBase (or glowBase × boost when
 * hovered), so glow-up/glow-down is smooth without per-mesh bookkeeping.
 */

const HOVER_BOOST = 3.2;

interface SideStyle {
  seg: number;
  flat: boolean;
  body: string;
  bodyEmissive: string;
  bodyGlow: number;
  accent: string;
  accentGlow: number;
  roughness: number;
  metalness: number;
}

const STYLES: Record<PieceColor, SideStyle> = {
  w: {
    seg: 24,
    flat: false,
    body: palette.stone,
    bodyEmissive: palette.goldBright,
    bodyGlow: 0.06,
    accent: palette.gold,
    accentGlow: 0.9,
    roughness: 0.88,
    metalness: 0.05,
  },
  b: {
    seg: 6,
    flat: true,
    body: palette.indigo,
    bodyEmissive: palette.violetGlow,
    bodyGlow: 0.22,
    accent: palette.violetGlow,
    accentGlow: 1.3,
    roughness: 0.32,
    metalness: 0.18,
  },
};

function Body({
  s,
  glow,
  children,
  ...meshProps
}: {
  s: SideStyle;
  /** override emissive base for accent meshes */
  glow?: number;
  children: React.ReactNode;
} & Omit<JSX.IntrinsicElements["mesh"], "children">) {
  const base = glow ?? s.bodyGlow;
  return (
    <mesh castShadow userData={{ glowBase: base }} {...meshProps}>
      {children}
      <meshStandardMaterial
        color={glow !== undefined ? s.accent : s.body}
        emissive={glow !== undefined ? s.accent : s.bodyEmissive}
        emissiveIntensity={base}
        roughness={s.roughness}
        metalness={s.metalness}
        flatShading={s.flat}
      />
    </mesh>
  );
}

function Sculpture({ type, s }: { type: PieceType; s: SideStyle }) {
  switch (type) {
    case "p": // pawn — a simple cone with a glowing tip bead
      return (
        <>
          <Body s={s} position={[0, 0.3, 0]}>
            <coneGeometry args={[0.2, 0.52, s.seg]} />
          </Body>
          <Body s={s} glow={s.accentGlow} position={[0, 0.6, 0]}>
            <sphereGeometry args={[0.055, 12, 12]} />
          </Body>
        </>
      );
    case "r": // rook — fortress tower, corner merlons, tiny lit windows
      return (
        <>
          <Body s={s} position={[0, 0.36, 0]}>
            <boxGeometry args={[0.34, 0.62, 0.34]} />
          </Body>
          {([-1, 1] as const).flatMap((ix) =>
            ([-1, 1] as const).map((iz) => (
              <Body
                key={`${ix}${iz}`}
                s={s}
                position={[ix * 0.125, 0.73, iz * 0.125]}
              >
                <boxGeometry args={[0.1, 0.14, 0.1]} />
              </Body>
            ))
          )}
          {[0.3, 0.5].map((y) => (
            <Body key={y} s={s} glow={s.accentGlow} position={[0.155, y, 0.06]}>
              <boxGeometry args={[0.05, 0.09, 0.06]} />
            </Body>
          ))}
          <Body s={s} glow={s.accentGlow} position={[0.06, 0.4, 0.155]}>
            <boxGeometry args={[0.06, 0.09, 0.05]} />
          </Body>
        </>
      );
    case "n": // knight — abstracted bird head: neck, crested skull, beak, eye
      return (
        <>
          <Body s={s} position={[0, 0.27, 0]}>
            <coneGeometry args={[0.21, 0.54, s.flat ? 5 : s.seg]} />
          </Body>
          <Body
            s={s}
            position={[0, 0.56, 0.03]}
            rotation={[-0.35, 0, 0]}
            scale={[0.85, 1.05, 1.35]}
          >
            <octahedronGeometry args={[0.155, 0]} />
          </Body>
          <Body s={s} position={[0, 0.58, 0.24]} rotation={[1.35, 0, 0]}>
            <coneGeometry args={[0.06, 0.26, 4]} />
          </Body>
          <Body s={s} glow={s.accentGlow} position={[0.09, 0.63, 0.1]}>
            <sphereGeometry args={[0.028, 8, 8]} />
          </Body>
          <Body s={s} glow={s.accentGlow} position={[-0.09, 0.63, 0.1]}>
            <sphereGeometry args={[0.028, 8, 8]} />
          </Body>
        </>
      );
    case "b": // bishop — tall taper with a floating glow bead in a notch
      return (
        <>
          <Body s={s} position={[0, 0.38, 0]}>
            <coneGeometry args={[0.19, 0.76, s.seg]} />
          </Body>
          <Body s={s} glow={s.accentGlow} position={[0, 0.82, 0]}>
            <sphereGeometry args={[0.06, 12, 12]} />
          </Body>
        </>
      );
    case "q": // queen — taper crowned with an emissive ring and orb
      return (
        <>
          <Body s={s} position={[0, 0.46, 0]}>
            <coneGeometry args={[0.235, 0.92, s.seg]} />
          </Body>
          <Body
            s={s}
            glow={s.accentGlow}
            position={[0, 0.78, 0]}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <torusGeometry args={[0.13, 0.024, 10, s.flat ? 7 : 32]} />
          </Body>
          <Body s={s} glow={s.accentGlow} position={[0, 1.0, 0]}>
            <sphereGeometry args={[0.075, 14, 14]} />
          </Body>
        </>
      );
    case "k": // king — tallest tower, capped by a bright floating orb
      return (
        <>
          <Body s={s} position={[0, 0.5, 0]}>
            <cylinderGeometry args={[0.13, 0.27, 1.0, s.seg]} />
          </Body>
          <Body s={s} position={[0, 1.04, 0]}>
            <boxGeometry args={[0.2, 0.06, 0.2]} />
          </Body>
          <Body s={s} glow={s.accentGlow} position={[0, 1.2, 0]}>
            <sphereGeometry args={[0.09, 16, 16]} />
          </Body>
        </>
      );
  }
}

interface PieceMeshProps {
  type: PieceType;
  color: PieceColor;
  /** world position of the square's surface center */
  target: [number, number, number];
  interactive: boolean;
  selected: boolean;
  entranceDelay: number;
  onClick: () => void;
}

export default function PieceMesh({
  type,
  color,
  target,
  interactive,
  selected,
  entranceDelay,
  onClick,
}: PieceMeshProps) {
  const group = useRef<Group>(null);
  const hovered = useRef(false);
  const spawned = useRef(false);
  const s = STYLES[color];
  const facing = color === "w" ? Math.PI : 0;

  useFrame(({ clock }, dt) => {
    const g = group.current;
    if (!g) return;

    // Entrance: drop in + grow once the board wave has passed underneath.
    if (!spawned.current) {
      const p = Math.min(
        1,
        Math.max(0, (clock.elapsedTime - entranceDelay) / 0.7)
      );
      const e = 1 - Math.pow(1 - p, 3);
      g.scale.setScalar(e);
      g.position.set(target[0], target[1] + (1 - e) * 1.6, target[2]);
      if (p >= 1) spawned.current = true;
      return;
    }

    // Glide toward the current square (moves are animated, not teleported).
    const lift = selected ? 0.22 : 0;
    const bob =
      hovered.current && interactive
        ? Math.sin(clock.elapsedTime * 3.2) * 0.05 + 0.09
        : 0;
    easing.damp3(
      g.position,
      [target[0], target[1] + lift + bob, target[2]],
      0.16,
      dt
    );

    // Emissive glow toward hovered/selected boost.
    const boost = selected || (hovered.current && interactive);
    g.traverse((obj) => {
      const mesh = obj as Mesh;
      if (!mesh.isMesh || mesh.userData.glowBase === undefined) return;
      const mat = mesh.material as MeshStandardMaterial;
      easing.damp(
        mat,
        "emissiveIntensity",
        mesh.userData.glowBase * (boost ? HOVER_BOOST : 1),
        0.14,
        dt
      );
    });
  });

  const handleOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    hovered.current = true;
    if (interactive) document.body.style.cursor = "pointer";
  };
  const handleOut = () => {
    hovered.current = false;
    document.body.style.cursor = "auto";
  };
  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onClick();
  };

  const sculpture = useMemo(
    () => <Sculpture type={type} s={s} />,
    [type, s]
  );

  return (
    <group
      ref={group}
      position={target}
      scale={0}
      onPointerOver={handleOver}
      onPointerOut={handleOut}
      onClick={handleClick}
    >
      <group rotation={[0, facing, 0]} scale={0.94}>
        {/* base plinth grounds every sculpture on its paving stone */}
        <Body s={s} position={[0, 0.03, 0]}>
          <cylinderGeometry args={[0.26, 0.29, 0.07, s.flat ? 6 : 24]} />
        </Body>
        {sculpture}
      </group>
    </group>
  );
}
