import { Color, MeshStandardMaterial } from "three";

/**
 * Vertical-gradient standard material. Monument Valley's towers are never one
 * flat color — each wall fades toward the sky at the top and the dawn glow at
 * the bottom. We inject a world-space Y mix into the standard shader so the
 * gradient survives lighting/shadows.
 */
export function gradientMaterial(opts: {
  top: string;
  bottom: string;
  yMin: number;
  yMax: number;
  roughness?: number;
}): MeshStandardMaterial {
  const mat = new MeshStandardMaterial({
    color: "#ffffff",
    roughness: opts.roughness ?? 0.92,
    metalness: 0.02,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uGradTop = { value: new Color(opts.top) };
    shader.uniforms.uGradBottom = { value: new Color(opts.bottom) };
    shader.uniforms.uGradRange = { value: [opts.yMin, opts.yMax] };
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying float vGradY;"
      )
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvGradY = (modelMatrix * vec4(position, 1.0)).y;"
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        [
          "#include <common>",
          "varying float vGradY;",
          "uniform vec3 uGradTop;",
          "uniform vec3 uGradBottom;",
          "uniform vec2 uGradRange;",
        ].join("\n")
      )
      .replace(
        "#include <color_fragment>",
        [
          "#include <color_fragment>",
          "diffuseColor.rgb *= mix(uGradBottom, uGradTop, smoothstep(uGradRange.x, uGradRange.y, vGradY));",
        ].join("\n")
      );
  };
  return mat;
}
