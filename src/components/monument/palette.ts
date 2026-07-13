/**
 * Monument Chess palette — soft Morandi/macaron pastels with a metallic gold
 * accent. Every 3D material and UI color derives from these tokens so the
 * scene reads as one system.
 */
export const palette = {
  // Sky gradient (night blue → dawn peach)
  nightTop: "#101638",
  nightMid: "#2E2F63",
  duskViolet: "#6B5A8E",
  dawnCoral: "#C98A7D",
  dawnPeach: "#F5C9A5",

  // Architecture
  coral: "#E8927C",
  peach: "#F2BE9E",
  tealDeep: "#2E6F7E",
  aqua: "#5FB8B4",
  turquoise: "#7FD8C6",
  lavender: "#B9A8DC",
  lavenderDeep: "#8E7BB8",

  // Accents
  gold: "#E9B458",
  goldBright: "#FFD98E",
  cyanGlow: "#7FE3D8",

  // Pieces
  stone: "#EFE6D8",
  stoneShade: "#D9CBBA",
  indigo: "#33306B",
  indigoDeep: "#232052",
  violetGlow: "#9A6BD4",

  // Board paving — classic black & white so the position reads at a glance;
  // both tones carry a faint warm/violet cast to stay inside the monument look.
  boardLight: "#F2EDE2",
  boardDark: "#2E2B3B",
} as const;

/** Classic isometric rig: camera sits along (1,1,1) → 45° azimuth, 35.26° elevation. */
export const ISO = {
  distance: 40,
  target: [0.4, 2.6, 0.4] as [number, number, number],
};

/** Entrance choreography (seconds from first frame). */
export const CUE = {
  tiers: 0.1,
  stairs: 0.7,
  arch: 0.9,
  board: 1.15,
  pieces: 2.0,
  title: 2.4,
  ui: 2.8,
};
