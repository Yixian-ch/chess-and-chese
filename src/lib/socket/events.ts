import type {
  GameState,
  PlayerColor,
  PromotionPiece,
  RoomInfo,
} from "@/lib/chess/types";

/**
 * Single source of truth for the real-time protocol. Both the client and the
 * server import these names and payload types, so the wire format stays
 * type-safe end to end — a renamed event or changed payload becomes a compile
 * error, not a silent runtime desync.
 */
export const SocketEvents = {
  // client → server
  JOIN_ROOM: "join_room",
  MOVE: "move",
  REQUEST_SYNC: "request_sync",
  HEARTBEAT: "heartbeat",
  REMATCH: "rematch",
  /** Dev-only: overwrite a room's position from a FEN. Ignored in production. */
  DEBUG_LOAD_FEN: "debug_load_fen",
  // server → client
  ROOM_JOINED: "room_joined",
  GAME_STATE_SYNC: "game_state_sync",
  PLAYER_DISCONNECTED: "player_disconnected",
  PLAYER_RECONNECTED: "player_reconnected",
  INVALID_MOVE: "invalid_move",
  ERROR: "error",
  REMATCH_ACCEPTED: "rematch_accepted",
  REMATCH_REJECTED: "rematch_rejected",
} as const;

/** A seat assignment — players are "w"/"b", everyone else spectates. */
export type Role = PlayerColor | "spectator";

// --- Client → Server payloads ----------------------------------------------

export interface JoinRoomPayload {
  roomId: string;
  /** Stable per-browser id so a reconnecting user reclaims their seat. */
  clientId: string;
  name: string;
}

export interface MovePayload {
  roomId: string;
  from: string;
  to: string;
  promotion?: PromotionPiece;
}

export interface RequestSyncPayload {
  roomId: string;
  clientId: string;
}

export interface DebugLoadFenPayload {
  roomId: string;
  fen: string;
}

// --- Server → Client payloads ----------------------------------------------

export interface RoomJoinedPayload {
  room: RoomInfo;
  you: { role: Role; clientId: string; name: string };
  state: GameState;
}

export interface GameStateSyncPayload {
  room: RoomInfo;
  state: GameState;
}

export interface PlayerPresencePayload {
  color: PlayerColor;
  name: string;
  connected: boolean;
  room: RoomInfo;
}

export interface ErrorPayload {
  code: string;
  message: string;
}

// --- Typed Socket.io event maps --------------------------------------------
// Keys MUST match the SocketEvents string values above.

export interface RematchPayload {
  roomId: string;
}

export interface RematchResultPayload {
  room: RoomInfo;
  state: GameState;
}

export interface ClientToServerEvents {
  join_room: (payload: JoinRoomPayload) => void;
  move: (payload: MovePayload) => void;
  request_sync: (payload: RequestSyncPayload) => void;
  /** RTT probe — server immediately acks with its timestamp. */
  heartbeat: (clientSentAt: number, ack: (serverTime: number) => void) => void;
  rematch: (payload: RematchPayload) => void;
  debug_load_fen: (payload: DebugLoadFenPayload) => void;
}

export interface ServerToClientEvents {
  room_joined: (payload: RoomJoinedPayload) => void;
  game_state_sync: (payload: GameStateSyncPayload) => void;
  player_disconnected: (payload: PlayerPresencePayload) => void;
  player_reconnected: (payload: PlayerPresencePayload) => void;
  invalid_move: (payload: ErrorPayload) => void;
  error: (payload: ErrorPayload) => void;
  rematch_accepted: (payload: RematchResultPayload) => void;
  rematch_rejected: (payload: ErrorPayload) => void;
}

/** Per-connection state we stash on the server socket for quick lookups. */
export interface SocketData {
  clientId?: string;
  roomId?: string;
}

export interface InterServerEvents {
  // reserved for multi-node fan-out later (Redis adapter)
  ping: () => void;
}
