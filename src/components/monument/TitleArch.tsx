"use client";

import { useContext, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Text } from "@react-three/drei";
import { Assembled, ReducedMotionContext, clamp01 } from "./assembly";
import { gradientMaterial } from "./materials";
import { CUE, palette } from "./palette";

/**
 * The great archway rising behind the board, with "MONUMENT CHESS" glowing in
 * its opening. The arch is axis-aligned like every Monument Valley structure;
 * only the type is turned 45° to face the camera square-on (under an
 * orthographic projection it renders perfectly flat, no keystone distortion).
 */
export default function TitleArch() {
  const reduced = useContext(ReducedMotionContext);
  // troika's Text mesh exposes fillOpacity directly
  const text = useRef<{ fillOpacity: number } | null>(null);

  const pillarMat = useMemo(
    () =>
      gradientMaterial({
        top: palette.lavender,
        bottom: palette.tealDeep,
        yMin: 1.5,
        yMax: 8.4,
      }),
    []
  );

  useFrame(({ clock }) => {
    if (text.current) {
      const p = reduced ? 1 : clamp01((clock.elapsedTime - CUE.title) / 1.4);
      text.current.fillOpacity = p * p;
    }
  });

  return (
    <Assembled delay={CUE.arch} duration={1.3} from={{ y: 9 }}>
      <group position={[0, 0, -5.2]}>
        {/* pillars */}
        {([-5.2, 5.2] as const).map((x) => (
          <mesh key={x} position={[x, 4.8, 0]} material={pillarMat} castShadow>
            <boxGeometry args={[0.9, 6.5, 0.9]} />
          </mesh>
        ))}
        {/* lintel */}
        <mesh position={[0, 8.4, 0]} material={pillarMat} castShadow>
          <boxGeometry args={[11.8, 0.85, 1.0]} />
        </mesh>
        {/* inner arc joining the pillars */}
        <mesh position={[0, 3.2, 0]}>
          <torusGeometry args={[4.75, 0.15, 12, 64, Math.PI]} />
          <meshStandardMaterial
            color={palette.gold}
            emissive={palette.gold}
            emissiveIntensity={0.4}
            metalness={0.65}
            roughness={0.3}
          />
        </mesh>
        {/* gold finials */}
        {([-5.2, 5.2] as const).map((x) => (
          <mesh key={x} position={[x, 9.05, 0]}>
            <sphereGeometry args={[0.24, 16, 16]} />
            <meshStandardMaterial
              color={palette.goldBright}
              emissive={palette.goldBright}
              emissiveIntensity={1.1}
              metalness={0.7}
              roughness={0.25}
            />
          </mesh>
        ))}

        {/* Glowing title, turned 45° to face the iso camera square-on.
            The +[4,4,4] offset slides it along the exact camera axis: its
            on-screen position is unchanged (orthographic projection), but it
            now draws in front of the pillars instead of clipping into them. */}
        <Text
          ref={text as never}
          font="/fonts/josefin-sans-300.woff"
          position={[4, 10.35, 4.7]}
          rotation={[0, Math.PI / 4, 0]}
          fontSize={0.7}
          letterSpacing={0.3}
          color={palette.goldBright}
          fillOpacity={0}
          anchorX="center"
          anchorY="middle"
        >
          MONUMENT CHESS
        </Text>
        <pointLight
          position={[0, 6.3, 1.6]}
          color={palette.goldBright}
          intensity={0.7}
          distance={7}
        />
      </group>
    </Assembled>
  );
}
