import { Chess } from "chess.js";
import {
  createGame,
  makeMove,
  toGameState,
} from "../lib/chess/engine";
import type {
  GameState,
  PlayerColor,
  PlayerInfo,
  RoomInfo,
} from "../lib/chess/types";
import type { MovePayload, Role } from "../lib/socket/events";

/**
 * A seat at the board. We keep the seat even while `connected` is false so a
 * player who drops on a flaky cross-border link can reclaim it on reconnect by
 * presenting the same `clientId`.
 */
interface Seat {
  clientId: string;
  name: string;
  socketId: string | null;
  connected: boolean;
}

interface Room {
  id: string;
  /** The single authoritative chess.js instance for this room. */
  game: Chess;
  seats: { w?: Seat; b?: Seat };
  spectators: Map<string, Seat>;
  createdAt: number;
}

export interface JoinResult {
  role: Role;
  room: Room;
  /** True when an existing, previously-disconnected seat was reclaimed. */
  reconnected: boolean;
}

export interface MoveResult {
  ok: boolean;
  error?: string;
}

/**
 * Server-side source of truth for all live games. Pure in-memory for now; the
 * public method surface is deliberately small so it can be backed by Redis
 * later without touching the socket handlers.
 */
class RoomManager {
  private rooms = new Map<string, Room>();
  /** socketId → where that socket is seated, for O(1) disconnect handling. */
  private socketIndex = new Map<string, { roomId: string; clientId: string }>();

  private getOrCreate(roomId: string): Room {
    let room = this.rooms.get(roomId);
    if (!room) {
      room = {
        id: roomId,
        game: createGame(),
        seats: {},
        spectators: new Map(),
        createdAt: Date.now(),
      };
      this.rooms.set(roomId, room);
    }
    return room;
  }

  getRoom(roomId: string): Room | undefined {
    return this.rooms.get(roomId);
  }

  /** Which color (if any) this client occupies in the room. */
  private colorOf(room: Room, clientId: string): PlayerColor | null {
    if (room.seats.w?.clientId === clientId) return "w";
    if (room.seats.b?.clientId === clientId) return "b";
    return null;
  }

  /**
   * Seat a connecting socket. First arrival → White, second → Black, the rest
   * spectate. A returning `clientId` reclaims its prior seat (and we report
   * `reconnected: true` so the server can broadcast a reconnection notice).
   */
  join(
    roomId: string,
    clientId: string,
    name: string,
    socketId: string
  ): JoinResult {
    const room = this.getOrCreate(roomId);

    // 1) Reclaim an existing player seat for this client.
    const existingColor = this.colorOf(room, clientId);
    if (existingColor) {
      const seat = room.seats[existingColor]!;
      const reconnected = !seat.connected;
      seat.socketId = socketId;
      seat.connected = true;
      if (name) seat.name = name;
      this.socketIndex.set(socketId, { roomId, clientId });
      return { role: existingColor, room, reconnected };
    }

    // 2) Reclaim an existing spectator entry.
    const existingSpectator = room.spectators.get(clientId);
    if (existingSpectator) {
      const reconnected = !existingSpectator.connected;
      existingSpectator.socketId = socketId;
      existingSpectator.connected = true;
      if (name) existingSpectator.name = name;
      this.socketIndex.set(socketId, { roomId, clientId });
      return { role: "spectator", room, reconnected };
    }

    // 3) Fresh assignment.
    const seat: Seat = { clientId, name, socketId, connected: true };
    let role: Role;
    if (!room.seats.w) {
      room.seats.w = seat;
      role = "w";
    } else if (!room.seats.b) {
      room.seats.b = seat;
      role = "b";
    } else {
      room.spectators.set(clientId, seat);
      role = "spectator";
    }

    this.socketIndex.set(socketId, { roomId, clientId });
    return { role, room, reconnected: false };
  }

  /**
   * Validate and apply a move on behalf of a client. Enforces seat ownership
   * and turn order — spectators and out-of-turn players are rejected.
   */
  applyMove(roomId: string, clientId: string, move: MovePayload): MoveResult {
    const room = this.rooms.get(roomId);
    if (!room) return { ok: false, error: "room_not_found" };

    const color = this.colorOf(room, clientId);
    if (!color) return { ok: false, error: "not_a_player" };
    if (room.game.turn() !== color) return { ok: false, error: "not_your_turn" };

    const applied = makeMove(room.game, {
      from: move.from,
      to: move.to,
      promotion: move.promotion,
    });
    if (!applied) return { ok: false, error: "illegal_move" };

    return { ok: true };
  }

  /**
   * Mark the socket's seat as disconnected (but keep it, for reconnection).
   * Returns the affected room/color so the caller can broadcast presence.
   */
  markDisconnected(socketId: string): { roomId?: string; color?: PlayerColor; room?: Room } {
    const ref = this.socketIndex.get(socketId);
    if (!ref) return {};
    this.socketIndex.delete(socketId);

    const room = this.rooms.get(ref.roomId);
    if (!room) return {};

    const color = this.colorOf(room, ref.clientId);
    if (color) {
      const seat = room.seats[color]!;
      seat.connected = false;
      seat.socketId = null;
      return { roomId: ref.roomId, color, room };
    }

    const spectator = room.spectators.get(ref.clientId);
    if (spectator) {
      spectator.connected = false;
      spectator.socketId = null;
    }
    return { roomId: ref.roomId, room };
  }

  /** Authoritative, serializable game snapshot for a room. */
  getState(roomId: string): GameState {
    const room = this.getOrCreate(roomId);
    return toGameState(room.game);
  }

  /** Public, serializable roster for a room. */
  toRoomInfo(room: Room): RoomInfo {
    const players: Partial<Record<PlayerColor, PlayerInfo>> = {};
    (["w", "b"] as PlayerColor[]).forEach((color) => {
      const seat = room.seats[color];
      if (seat) {
        players[color] = {
          id: seat.clientId,
          name: seat.name,
          color,
          connected: seat.connected,
        };
      }
    });

    const liveSpectators = [...room.spectators.values()].filter((s) => s.connected).length;

    return {
      id: room.id,
      status: room.seats.w && room.seats.b ? "playing" : "waiting",
      players,
      spectators: liveSpectators,
      createdAt: room.createdAt,
    };
  }

  /** Look up a seat's display name by color — used for presence messages. */
  nameOf(room: Room, color: PlayerColor): string {
    return room.seats[color]?.name ?? (color === "w" ? "White" : "Black");
  }
}

/** Process-wide singleton. */
export const roomManager = new RoomManager();
