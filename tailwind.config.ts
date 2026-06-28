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
        // Premium dark palette
        ink: {
          950: "#070a14",
          900: "#0b0f1d",
          800: "#111729",
          700: "#1a2238",
        },
        board: {
          light: "#e9eef6",
          dark: "#5b6b94",
        },
        accent: {
          DEFAULT: "#6366f1",
          glow: "#818cf8",
        },
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
      },
      boxShadow: {
        glow: "0 0 0 1px rgba(129,140,248,0.25), 0 12px 40px -12px rgba(99,102,241,0.55)",
        glass: "0 8px 32px -8px rgba(0,0,0,0.6), inset 0 1px 0 0 rgba(255,255,255,0.06)",
      },
      backgroundImage: {
        "app-gradient":
          "radial-gradient(1200px 600px at 15% -10%, rgba(99,102,241,0.18), transparent 55%), radial-gradient(900px 500px at 110% 10%, rgba(236,72,153,0.12), transparent 50%), linear-gradient(180deg, #070a14 0%, #0b0f1d 100%)",
      },
      keyframes: {
        "pulse-ring": {
          "0%": { boxShadow: "0 0 0 0 rgba(99,102,241,0.45)" },
          "70%": { boxShadow: "0 0 0 8px rgba(99,102,241,0)" },
          "100%": { boxShadow: "0 0 0 0 rgba(99,102,241,0)" },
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
