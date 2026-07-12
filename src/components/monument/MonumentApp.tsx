"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import MonumentScene from "./MonumentScene";
import { palette } from "./palette";

/**
 * Match-start screen: full-viewport sky gradient + isometric monument, with a
 * minimal UI overlay that fades in once the architecture has assembled.
 * "Begin match" creates a room and enters the existing socket game flow.
 */
export default function MonumentApp() {
  const router = useRouter();
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    setReducedMotion(
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }, []);

  const sky = useMemo(
    () =>
      `linear-gradient(180deg, ${palette.nightTop} 0%, ${palette.nightMid} 30%, ` +
      `${palette.duskViolet} 55%, ${palette.dawnCoral} 78%, ${palette.dawnPeach} 100%)`,
    []
  );

  const beginMatch = () => {
    const roomId = Math.random().toString(36).slice(2, 8);
    router.push(`/room/${roomId}`);
  };

  return (
    <main
      className="relative h-[100dvh] w-full overflow-hidden"
      style={{ background: sky }}
    >
      <MonumentScene reducedMotion={reducedMotion} />

      {/* soft vignette to seat the monument in the sky */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 90% 75% at 50% 45%, transparent 60%, rgba(16,22,56,0.35) 100%)",
        }}
      />

      {/* match-start overlay — CSS-timed to land after the assembly settles */}
      <div className="monument-overlay absolute inset-x-0 bottom-8 flex flex-col items-center gap-3 px-6 text-center">
        <p
          className="text-[11px] uppercase tracking-[0.45em]"
          style={{ color: palette.cyanGlow }}
        >
          Match start
        </p>
        <button
          onClick={beginMatch}
          className="rounded-full border px-8 py-3 text-sm uppercase tracking-[0.3em] backdrop-blur-sm transition-colors duration-300 focus:outline-none focus-visible:ring-2"
          style={{
            borderColor: palette.gold,
            color: palette.goldBright,
            background: "rgba(16,22,56,0.35)",
            boxShadow: `0 0 24px rgba(233,180,88,0.25)`,
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = "rgba(233,180,88,0.18)";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = "rgba(16,22,56,0.35)";
          }}
        >
          Begin match
        </button>
        <p className="text-xs" style={{ color: `${palette.dawnPeach}B3` }}>
          Creates a room — share the link to invite your opponent.
          <br />
          Or study the board above: white to move.
        </p>
      </div>
    </main>
  );
}
