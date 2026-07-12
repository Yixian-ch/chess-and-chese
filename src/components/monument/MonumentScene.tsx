"use client";

import { Canvas } from "@react-three/fiber";
import { ReducedMotionContext } from "./assembly";
import Architecture from "./Architecture";
import ChessStage from "./ChessStage";
import HoloScreen from "./HoloScreen";
import IsoRig from "./IsoRig";
import Stars from "./Stars";
import TitleArch from "./TitleArch";
import { palette } from "./palette";

/**
 * Scene composition. `flat` disables tone mapping so the pastel palette and
 * emissive glows render exactly as authored — the flat-color Monument Valley
 * look depends on it. The canvas is transparent; the sky gradient is CSS.
 */
export default function MonumentScene({ reducedMotion }: { reducedMotion: boolean }) {
  return (
    <Canvas
      flat
      shadows
      dpr={[1, 2]}
      gl={{ alpha: true, antialias: true }}
      style={{ background: "transparent" }}
    >
      <ReducedMotionContext.Provider value={reducedMotion}>
        <IsoRig />

        {/* pastel three-point light: warm key, cool aqua fill, lavender sky */}
        <ambientLight intensity={0.34} color="#CDBCE8" />
        <hemisphereLight args={[palette.lavender, palette.coral, 0.5]} />
        <directionalLight
          position={[9, 13, 7]}
          intensity={1.1}
          color="#FFF3E0"
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-camera-left={-12}
          shadow-camera-right={12}
          shadow-camera-top={12}
          shadow-camera-bottom={-12}
          shadow-bias={-0.0004}
        />
        <directionalLight
          position={[-9, 6, -5]}
          intensity={0.35}
          color={palette.aqua}
        />

        <Stars />
        <Architecture />
        <TitleArch />
        <HoloScreen />
        <ChessStage />
      </ReducedMotionContext.Provider>
    </Canvas>
  );
}
