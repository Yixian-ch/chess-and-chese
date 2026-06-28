import { useEffect, useRef, useState } from "react";

import type { AppClientSocket } from "@/lib/socket/client";

/**
 * Reports whether the link is currently in a dropped-and-retrying state, so the page
 * can show a "reconnecting" curtain without having to distinguish that from the very
 * first connect.
 */
export interface UseReconnectResult {
  reconnecting: boolean;
}

/**
 * Fires onReconnect only on a genuine RE-connection, never the initial connect. The
 * distinction matters: the first connect already triggers a fresh join + sync, so
 * running the resync callback there would be redundant, but a connect that follows a
 * drop means we may have missed moves and must force-pull authoritative state. The
 * callback is held in a ref so passing a fresh closure each render doesn't churn the
 * subscription.
 */
export function useReconnect(
  socket: AppClientSocket | null,
  onReconnect: () => void
): UseReconnectResult {
  const [reconnecting, setReconnecting] = useState(false);
  const hasConnected = useRef(false);
  const onReconnectRef = useRef(onReconnect);
  onReconnectRef.current = onReconnect;

  useEffect(() => {
    if (!socket) {
      return;
    }

    // The socket is a module-level singleton, so on a client-side remount it may
    // already be connected and its initial "connect" long past. Seed from the live
    // state so the next drop+recover is classified as a reconnect, not a first connect.
    if (socket.connected) {
      hasConnected.current = true;
    }

    const onConnect = () => {
      // Only a connect that follows a prior one is a genuine reconnect worth resyncing,
      // but the curtain must clear on EVERY connect — otherwise a reconnect that's
      // misclassified (or seeded above) would leave it stuck on permanently.
      if (hasConnected.current) {
        onReconnectRef.current();
      }
      hasConnected.current = true;
      setReconnecting(false);
    };

    const onDisconnect = () => {
      setReconnecting(true);
    };

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);

    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
    };
  }, [socket]);

  return { reconnecting };
}
