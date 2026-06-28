import { useEffect, useState } from "react";

import { getSocket } from "@/lib/socket/client";
import type { AppClientSocket } from "@/lib/socket/client";
import { SocketEvents } from "@/lib/socket/events";

/**
 * The four user-facing link states. We expose a coarse "reconnecting" rather than
 * raw attempt counts because the UI only needs to decide between "live", "trying",
 * and "gone" — the exact retry number is noise to a player staring at a board.
 */
export type ConnectionStatus =
  | "connecting"
  | "connected"
  | "reconnecting"
  | "disconnected";

/**
 * What useSocket hands back: the shared socket (null until the browser-only effect
 * runs, so SSR and the first paint stay safe), the coarse status for badges, and a
 * measured round-trip latency so cross-border players can see how laggy the link is.
 */
export interface UseSocketResult {
  socket: AppClientSocket | null;
  status: ConnectionStatus;
  latency: number | null;
}

/**
 * Owns the connection lifecycle and the heartbeat probe for the whole app. It never
 * disconnects the singleton on unmount — other hooks lease the same socket — it only
 * detaches its own listeners and timer, so tearing down one consumer can't sever the
 * link the rest of the page still depends on.
 */
export function useSocket(): UseSocketResult {
  const [socket, setSocket] = useState<AppClientSocket | null>(null);
  const [status, setStatus] = useState<ConnectionStatus>("connecting");
  const [latency, setLatency] = useState<number | null>(null);

  useEffect(() => {
    const s = getSocket();
    setSocket(s);

    // If the singleton was already live (created by an earlier hook), the "connect"
    // event has long since fired; seed the status so we don't sit on "connecting".
    if (s.connected) {
      setStatus("connected");
    }

    const onConnect = () => setStatus("connected");
    const onDisconnect = () => setStatus("disconnected");
    const onReconnectAttempt = () => setStatus("reconnecting");

    s.on("connect", onConnect);
    s.on("disconnect", onDisconnect);
    // Reconnect attempts live on the Manager, not the Socket, so subscribe via s.io.
    s.io.on("reconnect_attempt", onReconnectAttempt);

    // Probe latency on a slow cadence: frequent enough to feel current, rare enough
    // to stay invisible on a metered mobile connection. We only emit while connected
    // because a probe sent mid-outage would just queue and skew the next sample.
    const interval = setInterval(() => {
      if (!s.connected) {
        return;
      }
      const sentAt = Date.now();
      s.emit(SocketEvents.HEARTBEAT, sentAt, () => {
        setLatency(Date.now() - sentAt);
      });
    }, 5000);

    return () => {
      clearInterval(interval);
      s.off("connect", onConnect);
      s.off("disconnect", onDisconnect);
      s.io.off("reconnect_attempt", onReconnectAttempt);
    };
  }, []);

  return { socket, status, latency };
}
