import { useEffect, useRef, useState } from "react";

import {
  createGame,
  initialGameState,
  isLegalMove,
  makeMove as applyMoveToGame,
  toGameState,
} from "@/lib/chess/engine";
import type { GameState, PromotionPiece } from "@/lib/chess/types";
import type { RoomInfo } from "@/lib/chess/types";
import type { AppClientSocket } from "@/lib/socket/client";
import {
  SocketEvents,
  type ErrorPayload,
  type GameStateSyncPayload,
  type PlayerPresencePayload,
  type RematchResultPayload,
  type Role,
  type RoomJoinedPayload,
} from "@/lib/socket/events";
import type { Chess } from "chess.js";

/**
 * Everything the board UI needs to render and drive a game. The shape is frozen so
 * the page can destructure it directly: an authoritative snapshot, the roster, this
 * client's seat, the optimistic move entry point, a manual resync escape hatch, and
 * the last server complaint for a toast.
 */
export interface UseGameStateResult {
  state: GameState;
  room: RoomInfo | null;
  role: Role;
  name: string;
  makeMove: (from: string, to: string, promotion?: PromotionPiece) => boolean;
  requestSync: () => void;
  requestRematch: () => void;
  lastError: string | null;
}

/**
 * Owns the chess state and the move flow for one room. The design splits truth in
 * two: a mutable chess.js mirror held in a ref (so move legality can be checked and
 * applied without churning React state) and an immutable GameState in React state
 * (so the board re-renders). The server is always authoritative — every sync reseeds
 * the mirror from the server's FEN, which is precisely what heals the optimistic
 * divergence and cross-border desync that an unreliable link inevitably produces.
 */
export function useGameState(
  socket: AppClientSocket | null,
  params: { roomId: string; clientId: string; name: string }
): UseGameStateResult {
  const [state, setState] = useState<GameState>(() => initialGameState());
  const [room, setRoom] = useState<RoomInfo | null>(null);
  const [role, setRole] = useState<Role>("spectator");
  const [name, setName] = useState<string>(params.name);
  const [lastError, setLastError] = useState<string | null>(null);

  const gameRef = useRef<Chess>(createGame());

  // Pin the identity inputs in refs so the move/sync callbacks stay stable and the
  // listener effect doesn't tear down and rebuild every time a parent re-renders.
  const paramsRef = useRef(params);
  paramsRef.current = params;
  const roleRef = useRef<Role>(role);
  roleRef.current = role;
  const stateRef = useRef<GameState>(state);
  stateRef.current = state;

  useEffect(() => {
    if (!socket) {
      return;
    }

    // Announce ourselves; the server replies with ROOM_JOINED carrying our seat and
    // the current truth. Identity is read live from the ref so a later name change
    // can't re-join under a stale value on the next reconnect. We emit immediately
    // only if already connected; otherwise the "connect" handler alone fires it, so
    // the initial connection joins exactly once (no phantom PLAYER_RECONNECTED).
    const join = () => {
      const { roomId, clientId, name } = paramsRef.current;
      socket.emit(SocketEvents.JOIN_ROOM, { roomId, clientId, name });
    };
    if (socket.connected) {
      join();
    }
    socket.on("connect", join);

    const onRoomJoined = (payload: RoomJoinedPayload) => {
      setRole(payload.you.role);
      setName(payload.you.name);
      setRoom(payload.room);
      gameRef.current = createGame(payload.state.fen);
      setState(payload.state);
    };

    // The authoritative overwrite: blindly adopting the server's FEN is what cures
    // any optimistic move that the server later rejected or reordered.
    const onSync = (payload: GameStateSyncPayload) => {
      setRoom(payload.room);
      gameRef.current = createGame(payload.state.fen);
      setState(payload.state);
    };

    const onPresence = (payload: PlayerPresencePayload) => {
      setRoom(payload.room);
    };

    // A rejected MOVE means our optimistic view drifted from truth, so we surface the
    // message AND pull a fresh snapshot — that resync snaps the offending piece back.
    const onInvalidMove = (payload: ErrorPayload) => {
      setLastError(payload.message);
      socket.emit(SocketEvents.REQUEST_SYNC, {
        roomId: paramsRef.current.roomId,
        clientId: paramsRef.current.clientId,
      });
    };

    // Generic errors are display-only. We deliberately do NOT resync here: the server
    // can answer a REQUEST_SYNC with ERROR, so resyncing on ERROR would risk a tight
    // request_sync ↔ error loop with no backoff.
    const onError = (payload: ErrorPayload) => {
      setLastError(payload.message);
    };

    // Rematch accepted: the server has reset the game for both players.
    // We reseed the mirror from the new FEN and adopt the fresh state.
    const onRematchAccepted = (payload: RematchResultPayload) => {
      setRoom(payload.room);
      gameRef.current = createGame(payload.state.fen);
      setState(payload.state);
      setLastError(null);
    };

    // Rematch rejected: the other player declined, surface the message.
    const onRematchRejected = (payload: ErrorPayload) => {
      setLastError(payload.message);
    };

    socket.on(SocketEvents.ROOM_JOINED, onRoomJoined);
    socket.on(SocketEvents.GAME_STATE_SYNC, onSync);
    socket.on(SocketEvents.PLAYER_DISCONNECTED, onPresence);
    socket.on(SocketEvents.PLAYER_RECONNECTED, onPresence);
    socket.on(SocketEvents.INVALID_MOVE, onInvalidMove);
    socket.on(SocketEvents.ERROR, onError);
    socket.on(SocketEvents.REMATCH_ACCEPTED, onRematchAccepted);
    socket.on(SocketEvents.REMATCH_REJECTED, onRematchRejected);

    return () => {
      socket.off("connect", join);
      socket.off(SocketEvents.ROOM_JOINED, onRoomJoined);
      socket.off(SocketEvents.GAME_STATE_SYNC, onSync);
      socket.off(SocketEvents.PLAYER_DISCONNECTED, onPresence);
      socket.off(SocketEvents.PLAYER_RECONNECTED, onPresence);
      socket.off(SocketEvents.INVALID_MOVE, onInvalidMove);
      socket.off(SocketEvents.ERROR, onError);
      socket.off(SocketEvents.REMATCH_ACCEPTED, onRematchAccepted);
      socket.off(SocketEvents.REMATCH_REJECTED, onRematchRejected);
    };
  }, [socket]);

  /**
   * Tries a move with instant local feedback. We reject up front when it isn't our
   * seat or turn (spectators and out-of-turn taps never reach the wire), then verify
   * legality against the mirror. On success we optimistically advance both mirror and
   * state so the piece moves now, and emit MOVE; the server's GAME_STATE_SYNC will
   * reconcile authoritatively. Returning false tells the board to snap the piece back.
   */
  const makeMove = (
    from: string,
    to: string,
    promotion?: PromotionPiece
  ): boolean => {
    if (!socket) {
      return false;
    }
    if (roleRef.current !== "w" && roleRef.current !== "b") {
      return false;
    }
    if (stateRef.current.turn !== roleRef.current) {
      return false;
    }
    if (!isLegalMove(gameRef.current, from, to)) {
      return false;
    }

    const applied = applyMoveToGame(gameRef.current, { from, to, promotion });
    if (!applied) {
      return false;
    }
    setState(toGameState(gameRef.current));

    socket.emit(SocketEvents.MOVE, {
      roomId: paramsRef.current.roomId,
      from,
      to,
      promotion,
    });
    return true;
  };

  /**
   * Forces a pull of authoritative state. The page wires this to reconnection so a
   * board that drifted during an outage is yanked back to the server's FEN on return.
   */
  const requestSync = () => {
    if (!socket) {
      return;
    }
    socket.emit(SocketEvents.REQUEST_SYNC, {
      roomId: paramsRef.current.roomId,
      clientId: paramsRef.current.clientId,
    });
  };

  /**
   * Sends a rematch request to the server. Only players (w/b) should call this;
   * the server will forward the request to the opponent and handle acceptance.
   */
  const requestRematch = () => {
    if (!socket) {
      return;
    }
    socket.emit(SocketEvents.REMATCH, {
      roomId: paramsRef.current.roomId,
    });
  };

  return { state, room, role, name, makeMove, requestSync, requestRematch, lastError };
}
