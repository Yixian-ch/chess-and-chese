import { createServer } from "node:http";
import { parse } from "node:url";
import next from "next";
import { Server } from "socket.io";
import { registerSocketHandlers } from "./src/lib/socket/server";
import type {
  ClientToServerEvents,
  InterServerEvents,
  ServerToClientEvents,
  SocketData,
} from "./src/lib/socket/events";

/**
 * Custom Node entrypoint that fuses Next.js and Socket.io onto a single port.
 * Hosting both from one process (and one port) means the browser opens its
 * realtime socket against the very origin it loaded the app from — no second
 * port to expose, no extra CORS surface, and one thing to deploy. Run via tsx,
 * which is why every value import here uses a relative path: the "@/" alias
 * configured for the bundler is not understood by the tsx runtime.
 */
async function main(): Promise<void> {
  const dev = process.env.NODE_ENV !== "production";
  const port = Number(process.env.PORT) || 3000;

  const app = next({ dev });
  const handle = app.getRequestHandler();
  await app.prepare();

  // Next handles every HTTP request; we deliberately do not touch Socket.io's
  // own "/socket.io/" path here — Socket.io attaches its own upgrade/route
  // handlers to the same httpServer and intercepts those requests first.
  const httpServer = createServer((req, res) => {
    const parsedUrl = parse(req.url ?? "", true);
    handle(req, res, parsedUrl);
  });

  // Generous ping settings keep flaky, high-latency cross-border connections
  // from being falsely declared dead before a slow round trip completes.
  const io = new Server<
    ClientToServerEvents,
    ServerToClientEvents,
    InterServerEvents,
    SocketData
  >(httpServer, {
    pingInterval: 20000,
    pingTimeout: 25000,
    cors: {
      origin: process.env.NEXT_PUBLIC_API_URL ?? true,
      methods: ["GET", "POST"],
    },
  });

  registerSocketHandlers(io);

  httpServer.listen(port, () => {
    console.log(`> Ready on http://localhost:${port}`);
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
