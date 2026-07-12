import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/app/**/*.{ts,tsx}",
    "./src/components/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Monument night — the same indigo sky the landing scene is built on
        // (see src/components/monument/palette.ts).
        ink: {
          950: "#0C1130",
          900: "#101638",
          800: "#1A1E4A",
          700: "#2E2F63",
        },
        // Warm stone neutrals — the white pieces' material, used for text.
        sand: {
          100: "#F7F0E4",
          200: "#EFE6D8",
          300: "#D9CBBA",
          400: "#B8A995",
          500: "#978C7C",
          600: "#6E6659",
        },
        // Board paving from the monument's plaza.
        board: {
          light: "#F0C9BC",
          dark: "#66C2B4",
        },
        // Metallic gold accent — the monument's highlight metal.
        accent: {
          DEFAULT: "#E9B458",
          glow: "#FFD98E",
        },
        // Cyan hologram (the "MATCH START" screen) for live-turn signals.
        holo: "#7FE3D8",
        // Dawn coral for danger/check, aqua for success/connected.
        coral: {
          DEFAULT: "#E8927C",
          bright: "#F2A98F",
        },
        aqua: {
          DEFAULT: "#5FB8B4",
          bright: "#7FD8C6",
        },
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        display: ["var(--font-josefin)", "var(--font-inter)", "sans-serif"],
      },
      boxShadow: {
        glow: "0 0 0 1px rgba(233,180,88,0.25), 0 12px 40px -12px rgba(233,180,88,0.5)",
        glass:
          "0 8px 32px -8px rgba(6,9,28,0.6), inset 0 1px 0 0 rgba(245,201,165,0.08)",
      },
      backgroundImage: {
        // Night sky settling toward a coral dawn at the horizon — the in-game
        // continuation of the landing page's gradient.
        "app-gradient":
          "radial-gradient(900px 420px at 50% 110%, rgba(201,138,125,0.30), transparent 62%), radial-gradient(700px 380px at 88% -6%, rgba(127,227,216,0.10), transparent 55%), linear-gradient(180deg, #0C1130 0%, #101638 42%, #2E2F63 80%, #4E4278 100%)",
      },
      keyframes: {
        "pulse-ring": {
          "0%": { boxShadow: "0 0 0 0 rgba(233,180,88,0.45)" },
          "70%": { boxShadow: "0 0 0 8px rgba(233,180,88,0)" },
          "100%": { boxShadow: "0 0 0 0 rgba(233,180,88,0)" },
        },
        "fade-in-up": {
          "0%": { opacity: "0", transform: "translateY(8px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        "pulse-ring": "pulse-ring 2s infinite",
        "fade-in-up": "fade-in-up 0.4s ease-out both",
      },
    },
  },
  plugins: [],
};

export default config;
