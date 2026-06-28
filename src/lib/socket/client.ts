import { io } from "socket.io-client";
import type { Socket } from "socket.io-client";

import type {
  ClientToServerEvents,
  ServerToClientEvents,
} from "@/lib/socket/events";

/**
 * A fully-typed socket handle whose event maps mirror the server's. Pinning the
 * generics here means every emit/listen in the app is checked against the shared
 * contract, so a renamed or mistyped event fails at compile time rather than
 * silently going nowhere at runtime.
 */
export type AppClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

/**
 * Holds the one and only socket for the browser tab. Socket.IO multiplexes every
 * room and event over a single physical connection, so a second socket would just
 * burn a redundant transport and split listeners across connections that can race.
 */
let socket: AppClientSocket | null = null;

/**
 * Returns the process-wide socket, creating it lazily on first use. The hooks all
 * share this instance so connection state, heartbeats, and game listeners observe
 * the exact same link — reconnection logic only has one thing to reason about.
 *
 * Connection tuning targets jittery cross-border links: we retry forever with a
 * gentle exponential backoff (capped) so a phone that drops to a tunnel or flaky
 * Wi-Fi silently reattaches, and we keep polling as a fallback for networks that
 * block raw WebSockets.
 */
export function getSocket(): AppClientSocket {
  if (socket) {
    return socket;
  }

  const url =
    process.env.NEXT_PUBLIC_API_URL ||
    (typeof window !== "undefined" ? window.location.origin : "");

  socket = io(url, {
    autoConnect: true,
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 500,
    reconnectionDelayMax: 5000,
    timeout: 20000,
    transports: ["websocket", "polling"],
  });

  return socket;
}
