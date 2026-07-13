# Verify: chess_and_chese (Next.js + Socket.io real-time chess)

## Build & launch
- Build: `npm run build` (Next 14).
- Dev server: `npm run dev` (runs `tsx watch server.ts`, custom Socket.io server) → `http://localhost:3000`. Ready line: `> Ready on http://localhost:3000`.

## Driving a game (the surface is the browser)
- A room auto-joins on load: `http://localhost:3000/room/<any-id>`. No name form. First browser context becomes White, second becomes Black (identity is per-browser via `localStorage` key `cc:clientId`, so two Playwright **contexts** = two players).
- The board is the 3D WebGL plaza (`src/components/monument/GameBoard3D.tsx`). Moves are click-piece-then-click-square; there is no drag and no DOM per square — you must click canvas pixels.
- Square → pixel projection (orthographic camera, replicate `GameRig` + `chessState.ts`):
  - world XZ of square: `[file - 3.5, 4.5 - rank]` (file a=0); click height `surfaceY = 4.32` for empty squares, `+0.25` lift to hit a piece body.
  - camera (head-on 45° player view since feat/board-readability): pos `(0, 40, 40s)` with `s = orientation === "w" ? 1 : -1`, lookAt `(0, 4.18 - 0.7, 0)`, up `(0,1,0)`, `zoom = min(canvasW, canvasH) / 10.2`; pixel = canvas center + camera-space XY · zoom (y flipped). Always re-check these constants against `GameRig` before scripting clicks.
- Wait ~4s after load before clicking: pieces play an entrance animation and meshes animate to position.
- **Skip to late-game states (dev only):** append `?debug=promo` (both sides one push from promoting → promotion picker) or `?debug=mate` (white mates with Ra1→a8 → game over + Rematch button) or a raw `?fen=<urlencoded FEN>` to the room URL. The position loads once on join and syncs to everyone in the room; the param strips itself. Backed by the `debug_load_fen` socket event, hard-disabled when `NODE_ENV === "production"`.
- A promotion move opens a DOM overlay (`Promote to` + Queen/Rook/Bishop/Knight buttons) instead of moving immediately — assert on that text, then click a real DOM button (no canvas math needed).
- Text-level assertions: `document.body.innerText` contains `PLAYING AS WHITE`/`PLAYING AS BLACK`, move history SAN (`e4`, `e5`), and turn banners `YOUR MOVE` / `OPPONENT'S MOVE`.

## Gotchas
- Playwright isn't a project dep — `npm init -y && npm install playwright` in the scratchpad, launch with `channel: "chrome"` (system Chrome at /usr/bin/google-chrome).
- `/favicon.ico` 404s (public/ only holds fonts); ignore that console error, it's pre-existing.
