"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { MeshStandardMaterial } from "three";
import { Assembled } from "./assembly";
import { gradientMaterial } from "./materials";
import { CUE, palette } from "./palette";

/**
 * The floating monument the board crowns. Layout notes:
 *  - board paving sits at y≈4.3; the plinth + three tiers step down to y≈0.35
 *  - a four-sided keel underneath turns the structure into a floating island
 *  - stairs and landings float free of the tiers (orthographic projection
 *    makes them read as connected — the Monument Valley trick; further
 *    "impossible" loops can be added by aligning pieces in screen space)
 */

function useTierMaterials() {
  return useMemo(() => {
    const mats = {
      plinth: gradientMaterial({
        top: palette.lavender,
        bottom: palette.lavenderDeep,
        yMin: 3.5,
        yMax: 4.1,
      }),
      tier3: gradientMaterial({
        top: palette.coral,
        bottom: "#C4705F",
        yMin: 2.5,
        yMax: 3.6,
      }),
      tier2: gradientMaterial({
        top: palette.turquoise,
        bottom: palette.tealDeep,
        yMin: 1.5,
        yMax: 2.6,
      }),
      tier1: gradientMaterial({
        top: palette.peach,
        bottom: palette.coral,
        yMin: 0.3,
        yMax: 1.6,
      }),
      keel: gradientMaterial({
        top: palette.tealDeep,
        bottom: palette.nightMid,
        yMin: -4.0,
        yMax: 0.4,
      }),
      stone: gradientMaterial({
        top: palette.stone,
        bottom: palette.stoneShade,
        yMin: 1.5,
        yMax: 4.2,
      }),
    };
    return mats;
  }, []);
}

/** A floating flight of steps descending along +axis from a start point. */
function Staircase({
  start,
  steps,
  rise = 0.25,
  run = 0.42,
  width = 1.3,
  axis = "x",
  material,
}: {
  start: [number, number, number];
  steps: number;
  rise?: number;
  run?: number;
  width?: number;
  axis?: "x" | "z";
  material: MeshStandardMaterial;
}) {
  return (
    <group>
      {Array.from({ length: steps }, (_, i) => {
        const along = start[(axis === "x" ? 0 : 2)] + i * run;
        const y = start[1] - i * rise;
        const pos: [number, number, number] =
          axis === "x" ? [along, y, start[2]] : [start[0], y, along];
        const size: [number, number, number] =
          axis === "x" ? [run, 0.18, width] : [width, 0.18, run];
        return (
          <mesh key={i} position={pos} material={material} castShadow receiveShadow>
            <boxGeometry args={size} />
          </mesh>
        );
      })}
    </group>
  );
}

/** Arched doorway inset into a tier face (box + half-cylinder head). */
function Doorway({
  position,
  rotationY = 0,
}: {
  position: [number, number, number];
  rotationY?: number;
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh position={[0, -0.18, 0]}>
        <boxGeometry args={[0.68, 0.72, 0.14]} />
        <meshStandardMaterial
          color={palette.indigoDeep}
          emissive={palette.violetGlow}
          emissiveIntensity={0.18}
          roughness={0.9}
        />
      </mesh>
      <mesh position={[0, 0.18, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.34, 0.34, 0.14, 24]} />
        <meshStandardMaterial
          color={palette.indigoDeep}
          emissive={palette.violetGlow}
          emissiveIntensity={0.18}
          roughness={0.9}
        />
      </mesh>
    </group>
  );
}

/** Glowing aqua channel + pool + waterfall carved into the base tier. */
function WaterChannel() {
  const water = useRef<MeshStandardMaterial>(null);
  useFrame(({ clock }) => {
    if (water.current) {
      water.current.emissiveIntensity =
        0.75 + Math.sin(clock.elapsedTime * 1.6) * 0.2;
    }
  });
  const waterProps = {
    color: palette.aqua,
    emissive: palette.turquoise,
    roughness: 0.25,
    metalness: 0,
  };
  // The channel runs along the exposed east terrace band (x ≈ 5.4…6.6,
  // between the second tier's wall and the base tier's edge).
  return (
    <group>
      {/* trench */}
      <mesh position={[6.0, 1.56, 1.6]}>
        <boxGeometry args={[0.9, 0.1, 10.0]} />
        <meshStandardMaterial color={palette.indigoDeep} roughness={0.95} />
      </mesh>
      {/* flowing water */}
      <mesh position={[6.0, 1.6, 1.6]}>
        <boxGeometry args={[0.62, 0.05, 9.8]} />
        <meshStandardMaterial ref={water} {...waterProps} emissiveIntensity={0.8} />
      </mesh>
      {/* source pool at the channel's head */}
      <mesh position={[6.0, 1.585, -3.9]}>
        <cylinderGeometry args={[0.55, 0.55, 0.07, 28]} />
        <meshStandardMaterial {...waterProps} emissiveIntensity={0.65} />
      </mesh>
      <mesh position={[6.0, 1.62, -3.9]} rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.55, 0.04, 10, 40]} />
        <meshStandardMaterial
          color={palette.gold}
          emissive={palette.gold}
          emissiveIntensity={0.35}
          metalness={0.6}
          roughness={0.35}
        />
      </mesh>
      {/* waterfall spilling off the front edge */}
      <mesh position={[6.0, 0.75, 6.62]}>
        <planeGeometry args={[0.62, 1.7]} />
        <meshStandardMaterial
          {...waterProps}
          emissiveIntensity={0.55}
          transparent
          opacity={0.85}
        />
      </mesh>
    </group>
  );
}

/** Small companion tower with a dome — pure silhouette dressing. */
function SideTower({
  position,
  height,
  width,
  bodyTop,
  bodyBottom,
  domeColor,
}: {
  position: [number, number, number];
  height: number;
  width: number;
  bodyTop: string;
  bodyBottom: string;
  domeColor: string;
}) {
  const body = useMemo(
    () =>
      gradientMaterial({
        top: bodyTop,
        bottom: bodyBottom,
        yMin: position[1],
        yMax: position[1] + height,
      }),
    [bodyTop, bodyBottom, position, height]
  );
  return (
    <group position={position}>
      <mesh position={[0, height / 2, 0]} material={body} castShadow>
        <boxGeometry args={[width, height, width]} />
      </mesh>
      <mesh position={[0, height, 0]}>
        <sphereGeometry
          args={[width * 0.56, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]}
        />
        <meshStandardMaterial
          color={domeColor}
          emissive={domeColor}
          emissiveIntensity={0.22}
          roughness={0.55}
          metalness={0.2}
        />
      </mesh>
      <mesh position={[0, height + width * 0.62, 0]}>
        <sphereGeometry args={[0.09, 12, 12]} />
        <meshStandardMaterial
          color={palette.goldBright}
          emissive={palette.goldBright}
          emissiveIntensity={1.2}
        />
      </mesh>
      {/* glowing arch window */}
      <Doorway position={[0, height * 0.45, width / 2 - 0.02]} />
    </group>
  );
}

export default function Architecture() {
  const mats = useTierMaterials();

  return (
    <group>
      {/* ——— stacked tiers, rising from below in sequence ——— */}
      <Assembled delay={CUE.tiers} duration={1.2} from={{ y: -8 }}>
        {/* wider than the tiers above so an open terrace rings the monument */}
        <mesh position={[0, 0.95, 0]} material={mats.tier1} receiveShadow>
          <boxGeometry args={[13.2, 1.2, 13.2]} />
        </mesh>
        {/* keel — the floating-island underside */}
        <mesh position={[0, -1.75, 0]} rotation={[Math.PI, Math.PI / 4, 0]} material={mats.keel}>
          <coneGeometry args={[9.33, 4.2, 4]} />
        </mesh>
        <WaterChannel />
      </Assembled>

      <Assembled delay={CUE.tiers + 0.18} duration={1.2} from={{ y: -8 }}>
        <mesh position={[0, 2.05, 0]} material={mats.tier2} receiveShadow>
          <boxGeometry args={[10.8, 1.0, 10.8]} />
        </mesh>
        <Doorway position={[-3.0, 1.98, 5.34]} />
        <Doorway position={[-1.5, 1.98, 5.34]} />
        <Doorway position={[3.4, 1.98, 5.34]} />
      </Assembled>

      <Assembled delay={CUE.tiers + 0.36} duration={1.2} from={{ y: -8 }}>
        <mesh position={[0, 3.0, 0]} material={mats.tier3} receiveShadow>
          <boxGeometry args={[9.6, 0.9, 9.6]} />
        </mesh>
      </Assembled>

      <Assembled delay={CUE.tiers + 0.54} duration={1.2} from={{ y: -8 }}>
        <mesh position={[0, 3.79, 0]} material={mats.plinth} receiveShadow>
          <boxGeometry args={[8.7, 0.5, 8.7]} />
        </mesh>
      </Assembled>

      {/* ——— stairs sliding in from the sides ——— */}
      <Assembled delay={CUE.stairs} duration={1.0} from={{ x: 7, ry: Math.PI / 2 }}>
        <Staircase
          start={[4.62, 3.95, 2.2]}
          steps={6}
          material={mats.stone}
          axis="x"
        />
        {/* floating landing + gate: from the iso camera it reads as a door
            back into the tower — the seed of an impossible loop */}
        <mesh position={[7.6, 2.4, 2.2]} material={mats.stone} castShadow>
          <boxGeometry args={[1.7, 0.3, 1.7]} />
        </mesh>
        <Doorway position={[7.6, 3.1, 2.2]} rotationY={Math.PI / 4} />
      </Assembled>

      <Assembled delay={CUE.stairs + 0.15} duration={1.0} from={{ z: -6, ry: -Math.PI / 2 }}>
        <Staircase
          start={[-2.6, 2.46, -5.6]}
          steps={4}
          run={-0.42}
          material={mats.stone}
          axis="z"
        />
      </Assembled>

      {/* ——— companion towers ——— */}
      <Assembled delay={CUE.arch + 0.2} duration={1.1} from={{ y: 7 }}>
        <SideTower
          position={[-8.6, 0.7, 3.2]}
          height={3.1}
          width={1.7}
          bodyTop={palette.peach}
          bodyBottom={palette.coral}
          domeColor={palette.gold}
        />
      </Assembled>
      <Assembled delay={CUE.arch + 0.35} duration={1.1} from={{ y: 7 }}>
        <SideTower
          position={[7.9, 2.6, -6.8]}
          height={4.4}
          width={1.3}
          bodyTop={palette.turquoise}
          bodyBottom={palette.tealDeep}
          domeColor={palette.lavender}
        />
      </Assembled>
    </group>
  );
}
