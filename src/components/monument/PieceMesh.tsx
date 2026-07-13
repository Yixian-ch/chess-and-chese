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
    case "p": // pawn — the classic squat taper with a round ball head
      return (
        <>
          <Body s={s} position={[0, 0.19, 0]}>
            <coneGeometry args={[0.19, 0.34, s.seg]} />
          </Body>
          <Body s={s} position={[0, 0.42, 0]}>
            <sphereGeometry args={[0.125, s.flat ? 6 : 16, s.flat ? 4 : 12]} />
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
    case "b": // bishop — tall taper wearing a mitre: egg head, glowing slit, tip bead
      return (
        <>
          <Body s={s} position={[0, 0.29, 0]}>
            <coneGeometry args={[0.2, 0.58, s.seg]} />
          </Body>
          <Body
            s={s}
            position={[0, 0.66, 0]}
            scale={[1, 1.4, 1]}
          >
            <sphereGeometry args={[0.13, s.flat ? 6 : 16, s.flat ? 4 : 12]} />
          </Body>
          {/* the mitre's diagonal cut, drawn as a glowing slash across the head */}
          <Body
            s={s}
            glow={s.accentGlow}
            position={[0, 0.68, 0]}
            rotation={[0, 0, -0.7]}
          >
            <boxGeometry args={[0.34, 0.035, 0.05]} />
          </Body>
          <Body s={s} glow={s.accentGlow} position={[0, 0.91, 0]}>
            <sphereGeometry args={[0.045, 10, 10]} />
          </Body>
        </>
      );
    case "q": // queen — tall taper with a spiked coronet around a glowing orb
      return (
        <>
          <Body s={s} position={[0, 0.42, 0]}>
            <coneGeometry args={[0.24, 0.84, s.seg]} />
          </Body>
          <Body
            s={s}
            glow={s.accentGlow}
            position={[0, 0.86, 0]}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <torusGeometry args={[0.115, 0.022, 8, s.flat ? 7 : 28]} />
          </Body>
          {Array.from({ length: 6 }, (_, i) => {
            const a = (i / 6) * Math.PI * 2;
            return (
              <Body
                key={i}
                s={s}
                position={[Math.cos(a) * 0.1, 0.95, Math.sin(a) * 0.1]}
              >
                <coneGeometry args={[0.032, 0.13, s.flat ? 4 : 8]} />
              </Body>
            );
          })}
          <Body s={s} glow={s.accentGlow} position={[0, 1.04, 0]}>
            <sphereGeometry args={[0.06, 12, 12]} />
          </Body>
        </>
      );
    case "k": // king — tallest tower, crown band and a cross finial
      return (
        <>
          <Body s={s} position={[0, 0.48, 0]}>
            <cylinderGeometry args={[0.14, 0.27, 0.96, s.seg]} />
          </Body>
          <Body
            s={s}
            glow={s.accentGlow}
            position={[0, 0.94, 0]}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <torusGeometry args={[0.14, 0.028, 8, s.flat ? 7 : 28]} />
          </Body>
          <Body s={s} position={[0, 1.0, 0]}>
            <boxGeometry args={[0.22, 0.06, 0.22]} />
          </Body>
          {/* the cross every player scans for first */}
          <Body s={s} glow={s.accentGlow} position={[0, 1.16, 0]}>
            <boxGeometry args={[0.045, 0.26, 0.045]} />
          </Body>
          <Body s={s} glow={s.accentGlow} position={[0, 1.21, 0]}>
            <boxGeometry args={[0.17, 0.045, 0.045]} />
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
