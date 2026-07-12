"use client";

import { useLayoutEffect, useRef } from "react";
import { useThree } from "@react-three/fiber";
import { OrthographicCamera } from "@react-three/drei";
import type { OrthographicCamera as OrthoCam } from "three";
import { ISO } from "./palette";

/**
 * Strict isometric rig. An OrthographicCamera positioned along (1,1,1) gives
 * the classic 45° / 35.26° Monument Valley projection — parallel lines stay
 * parallel, which is what makes the impossible-geometry alignment tricks
 * possible. Zoom is derived from the viewport so the monument always fits.
 */
export default function IsoRig() {
  const camera = useRef<OrthoCam>(null);
  const size = useThree((s) => s.size);

  useLayoutEffect(() => {
    const cam = camera.current;
    if (!cam) return;
    cam.position.set(ISO.distance, ISO.distance, ISO.distance);
    cam.lookAt(...ISO.target);
    // The whole composition is ~30 world-units wide / ~22 tall in screen space.
    cam.zoom = Math.min(size.width / 30, size.height / 21);
    cam.updateProjectionMatrix();
  }, [size]);

  return (
    <OrthographicCamera ref={camera} makeDefault near={-100} far={300} />
  );
}
