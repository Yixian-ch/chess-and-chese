"use client";

import dynamic from "next/dynamic";

/**
 * The 3D match-start scene is client-only (WebGL); while it loads we show the
 * same sky gradient so there's no flash.
 */
const MonumentApp = dynamic(() => import("@/components/monument/MonumentApp"), {
  ssr: false,
  loading: () => (
    <div
      className="h-[100dvh] w-full"
      style={{
        background:
          "linear-gradient(180deg, #101638 0%, #2E2F63 30%, #6B5A8E 55%, #C98A7D 78%, #F5C9A5 100%)",
      }}
    />
  ),
});

export default function Home() {
  return <MonumentApp />;
}
