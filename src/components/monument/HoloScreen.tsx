"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Text } from "@react-three/drei";
import { AdditiveBlending, MeshBasicMaterial } from "three";
import { Assembled } from "./assembly";
import { CUE, palette } from "./palette";

/**
 * Tiny holographic status screen embedded in the second tier's east face,
 * flickering "MATCH START" in cyan — the monument's one piece of technology.
 */
export default function HoloScreen() {
  const glass = useRef<MeshBasicMaterial>(null);
  const glow = useRef<{ fillOpacity: number } | null>(null);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    // gentle pulse with an occasional flicker
    const pulse = 0.16 + 0.05 * Math.sin(t * 2.1);
    const flicker = Math.sin(t * 23.0) > 0.96 ? 0.08 : 0;
    if (glass.current) glass.current.opacity = pulse + flicker;
    if (glow.current) {
      glow.current.fillOpacity = 0.8 + 0.2 * Math.sin(t * 2.1 + 1.2);
    }
  });

  return (
    <Assembled delay={CUE.tiers + 0.18} duration={1.2} from={{ y: -8 }}>
      <group
        position={[5.42, 2.02, 1.9]}
        rotation={[0, Math.PI / 2, 0]}
        scale={1.25}
      >
        {/* frame */}
        <mesh position={[0, 0, -0.03]}>
          <boxGeometry args={[1.9, 1.06, 0.06]} />
          <meshStandardMaterial color="#15132E" roughness={0.85} />
        </mesh>
        {/* holographic glass */}
        <mesh>
          <planeGeometry args={[1.72, 0.88]} />
          <meshBasicMaterial
            ref={glass}
            color={palette.cyanGlow}
            transparent
            opacity={0.18}
            blending={AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
        <Text
          ref={glow as never}
          font="/fonts/josefin-sans-300.woff"
          position={[0, 0.08, 0.02]}
          fontSize={0.21}
          letterSpacing={0.28}
          color={palette.cyanGlow}
          outlineWidth={0}
          outlineBlur={0.05}
          outlineColor={palette.cyanGlow}
          anchorX="center"
          anchorY="middle"
        >
          MATCH START
        </Text>
        <Text
          font="/fonts/josefin-sans-300.woff"
          position={[0, -0.22, 0.02]}
          fontSize={0.09}
          letterSpacing={0.42}
          color={palette.goldBright}
          fillOpacity={0.75}
          anchorX="center"
          anchorY="middle"
        >
          AWAITING PLAYERS
        </Text>
        <pointLight
          position={[0, 0, 0.8]}
          color={palette.cyanGlow}
          intensity={0.5}
          distance={4}
        />
      </group>
    </Assembled>
  );
}
