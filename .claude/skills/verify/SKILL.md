# Verify: chess_and_chese (Next.js + Socket.io real-time chess)

## Build & launch
- Build: `npm run build` (Next 14).
- Dev server: `npm run dev` (runs `tsx watch server.ts`, custom Socket.io server) → `http://localhost:3000`. Ready line: `> Ready on http://localhost:3000`.

## Driving a game (the surface is the browser)
- A room auto-joins on load: `http://localhost:3000/room/<any-id>`. No name form. First browser context becomes White, second becomes Black (identity is per-browser via `localStorage` key `cc:clientId`, so two Playwright **contexts** = two players).
- The board is the 3D WebGL plaza (`src/components/monument/GameBoard3D.tsx`). Moves are click-piece-then-click-square; there is no drag and no DOM per square — you must click canvas pixels.
- Square → pixel projection (orthographic iso camera, replicate `GameRig` + `chessState.ts`):
  - world XZ of square: `[file - 3.5, 4.5 - rank]` (file a=0); click height `surfaceY = 4.32` for empty squares, `+0.25` lift to hit a piece body.
  - camera: pos `(40s, 40, 40s)` with `s = orientation === "w" ? 1 : -1`, lookAt `(0, 4.18 - 0.7, 0)`, up `(0,1,0)`, `zoom = min(canvasW, canvasH) / 12.6`; pixel = canvas center + camera-space XY · zoom (y flipped).
  - A working script with this math: written once at scratchpad `verify3d.mjs` (Playwright, two contexts, plays 1. e4 e5 and screenshots each step). Re-create from this recipe if gone.
- Wait ~4s after load before clicking: pieces play an entrance animation and meshes animate to position.
- Text-level assertions: `document.body.innerText` contains `PLAYING AS WHITE`/`PLAYING AS BLACK`, move history SAN (`e4`, `e5`), and turn banners `YOUR MOVE` / `OPPONENT'S MOVE`.

## Gotchas
- Playwright isn't a project dep — `npm init -y && npm install playwright` in the scratchpad, launch with `channel: "chrome"` (system Chrome at /usr/bin/google-chrome).
- `/favicon.ico` 404s (public/ only holds fonts); ignore that console error, it's pre-existing.
