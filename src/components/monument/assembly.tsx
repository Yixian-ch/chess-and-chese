"use client";

import {
  createContext,
  useContext,
  useMemo,
  useRef,
  type ReactNode,
} from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";

/**
 * Entrance ("assembly") system. Every architectural element starts displaced
 * off-screen and eases back to an offset of zero, mirroring how a Monument
 * Valley level unfolds. Children are authored at their FINAL transform; the
 * wrapper only applies a decaying offset, so layout code stays readable.
 */

export const ReducedMotionContext = createContext(false);

/** Mild back-ease: overshoots slightly so blocks "snap" into place. */
export function easeOutBack(p: number, c = 0.9): number {
  const q = p - 1;
  return 1 + q * q * ((c + 1) * q + c);
}

export function easeOutCubic(p: number): number {
  return 1 - Math.pow(1 - p, 3);
}

export function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export interface AssembleFrom {
  x?: number;
  y?: number;
  z?: number;
  /** radians of extra Y rotation to unwind */
  ry?: number;
  rx?: number;
  /** start scale (defaults to 1 = no scaling) */
  scale?: number;
}

interface AssembledProps {
  delay: number;
  duration?: number;
  from: AssembleFrom;
  children: ReactNode;
}

export function Assembled({
  delay,
  duration = 1.1,
  from,
  children,
}: AssembledProps) {
  const reduced = useContext(ReducedMotionContext);
  const group = useRef<Group>(null);
  const done = useRef(false);
  const f = useMemo(
    () => ({
      x: from.x ?? 0,
      y: from.y ?? 0,
      z: from.z ?? 0,
      ry: from.ry ?? 0,
      rx: from.rx ?? 0,
      scale: from.scale ?? 1,
    }),
    [from.x, from.y, from.z, from.ry, from.rx, from.scale]
  );

  useFrame(({ clock }) => {
    const g = group.current;
    if (!g || done.current) return;
    const p = reduced ? 1 : clamp01((clock.elapsedTime - delay) / duration);
    const rest = 1 - easeOutBack(p);
    g.position.set(f.x * rest, f.y * rest, f.z * rest);
    g.rotation.set(f.rx * rest, f.ry * rest, 0);
    if (f.scale !== 1) {
      // Scale uses a plain cubic ease — back-ease near zero could flip signs.
      const s = f.scale + (1 - f.scale) * easeOutCubic(p);
      g.scale.setScalar(s);
    }
    if (p >= 1) done.current = true;
  });

  return <group ref={group}>{children}</group>;
}
