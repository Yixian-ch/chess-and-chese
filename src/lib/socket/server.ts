import { roomManager } from "../../server/roomManager";
import { SocketEvents } from "./events";
import type { PlayerColor } from "../chess/types";
import type {
  ClientToServerEvents,
  InterServerEvents,
  JoinRoomPayload,
  MovePayload,
  RequestSyncPayload,
  ServerToClientEvents,
  SocketData,
} from "./events";
import type { Server, Socket } from "socket.io";

type ChessServer = Server<
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  SocketData
>;

type ChessSocket = Socket<
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  SocketData
>;

/**
 * Wires every realtime event for a connection. The server is the single source
 * of truth: clients never mutate game state themselves, they only request moves
 * and the server replies with the authoritative snapshot. That is why every
 * emit below recomputes the room/state fresh from `roomManager` right before
 * sending — there is no cached client-shaped state to drift out of sync.
 */
export function registerSocketHandlers(io: ChessServer): void {
  io.on("connection", (socket: ChessSocket) => {
    // --- Join a room --------------------------------------------------------
    // Seats the client, confirms its role to it alone, and nudges everyone else
    // so their rosters reflect the new arrival. We refuse malformed joins
    // outright rather than create a half-initialised seat.
    socket.on(SocketEvents.JOIN_ROOM, (payload: JoinRoomPayload) => {
      if (!payload?.roomId || !payload?.clientId) {
        socket.emit(SocketEvents.ERROR, {
          code: "bad_request",
          message: "join_room requires roomId and clientId.",
        });
        return;
      }

      const { roomId, clientId, name } = payload;
      socket.join(roomId);

      const { role, room, reconnected } = roomManager.join(
        roomId,
        clientId,
        name,
        socket.id,
        (r) => {
          // Turn timer expired — broadcast the timeout result to all clients.
          io.to(roomId).emit(SocketEvents.GAME_STATE_SYNC, {
            room: roomManager.toRoomInfo(r),
            state: roomManager.getState(roomId),
          });
        }
      );

      // Remember where this socket sits so disconnect handling is O(1).
      socket.data.clientId = clientId;
      socket.data.roomId = roomId;

      // The joining socket gets the full picture: its role plus current state.
      socket.emit(SocketEvents.ROOM_JOINED, {
        room: roomManager.toRoomInfo(room),
        you: {
          role,
          clientId,
          name:
            role === "spectator"
              ? name
              : roomManager.nameOf(room, role as PlayerColor),
        },
        state: roomManager.getState(roomId),
      });

      // Everyone already in the room needs the updated roster/state.
      socket.to(roomId).emit(SocketEvents.GAME_STATE_SYNC, {
        room: roomManager.toRoomInfo(room),
        state: roomManager.getState(roomId),
      });

      // A returning player (not a spectator) warrants an explicit presence ping
      // so the others can clear any "opponent disconnected" indicator.
      if (reconnected && role !== "spectator") {
        socket.to(roomId).emit(SocketEvents.PLAYER_RECONNECTED, {
          color: role,
          name: roomManager.nameOf(room, role as PlayerColor),
          connected: true,
          room: roomManager.toRoomInfo(room),
        });
      }
    });

    // --- Apply a move -------------------------------------------------------
    // The room manager validates seat ownership, turn order, and legality. On
    // success we broadcast the new authoritative state to ALL sockets (including
    // the mover) so every client converges on the same FEN; on failure only the
    // offender hears about it.
    socket.on(SocketEvents.MOVE, (payload: MovePayload) => {
      const { clientId, roomId } = socket.data;
      if (!roomId || !clientId || !payload?.roomId) {
        socket.emit(SocketEvents.INVALID_MOVE, {
          code: "bad_request",
          message: "Move rejected: missing room or client identity.",
        });
        return;
      }

      const result = roomManager.applyMove(
        roomId,
        clientId,
        payload,
        (room) => {
          // Turn timer expired — broadcast the timeout result to all clients.
          io.to(roomId).emit(SocketEvents.GAME_STATE_SYNC, {
            room: roomManager.toRoomInfo(room),
            state: roomManager.getState(roomId),
          });
        }
      );
      if (!result.ok) {
        socket.emit(SocketEvents.INVALID_MOVE, {
          code: result.error ?? "illegal",
          message: `Move rejected: ${result.error ?? "illegal move"}.`,
        });
        return;
      }

      const room = roomManager.getRoom(roomId);
      if (!room) return;

      io.to(roomId).emit(SocketEvents.GAME_STATE_SYNC, {
        room: roomManager.toRoomInfo(room),
        state: roomManager.getState(roomId),
      });
    });

    // --- Resync on demand ---------------------------------------------------
    // A client that has been offline or suspects it missed an update can pull
    // the authoritative snapshot at any time. Guard against unknown rooms so we
    // never fabricate empty state.
    socket.on(SocketEvents.REQUEST_SYNC, (payload: RequestSyncPayload) => {
      if (!payload?.roomId || !payload?.clientId) {
        socket.emit(SocketEvents.ERROR, {
          code: "bad_request",
          message: "request_sync requires roomId and clientId.",
        });
        return;
      }

      const room = roomManager.getRoom(payload.roomId);
      if (!room) {
        socket.emit(SocketEvents.ERROR, {
          code: "room_not_found",
          message: "Cannot sync: room does not exist.",
        });
        return;
      }

      socket.emit(SocketEvents.GAME_STATE_SYNC, {
        room: roomManager.toRoomInfo(room),
        state: roomManager.getState(payload.roomId),
      });
    });

    // --- Rematch ------------------------------------------------------------
    // A player requests a rematch after the game ends. The server resets the
    // board and broadcasts the new state to everyone in the room.
    socket.on(SocketEvents.REMATCH, (payload) => {
      const { roomId } = socket.data;
      if (!roomId || !payload?.roomId) {
        socket.emit(SocketEvents.REMATCH_REJECTED, {
          code: "bad_request",
          message: "Rematch rejected: missing room identity.",
        });
        return;
      }

      const room = roomManager.resetGame(roomId, (r) => {
        // Turn timer expired during the rematch game.
        io.to(roomId).emit(SocketEvents.GAME_STATE_SYNC, {
          room: roomManager.toRoomInfo(r),
          state: roomManager.getState(roomId),
        });
      });

      if (!room) {
        socket.emit(SocketEvents.REMATCH_REJECTED, {
          code: "room_not_found",
          message: "Rematch rejected: room does not exist.",
        });
        return;
      }

      io.to(roomId).emit(SocketEvents.REMATCH_ACCEPTED, {
        room: roomManager.toRoomInfo(room),
        state: roomManager.getState(roomId),
      });
    });

    // --- Dev-only: load an arbitrary position --------------------------------
    // Lets a developer jump straight to a promotion / mate-in-one / endgame
    // position instead of playing a full game. Hard-disabled in production.
    socket.on(SocketEvents.DEBUG_LOAD_FEN, (payload) => {
      if (process.env.NODE_ENV === "production") return;
      if (!payload?.roomId || !payload?.fen) return;

      if (!roomManager.loadFen(payload.roomId, payload.fen)) {
        socket.emit(SocketEvents.ERROR, {
          code: "bad_fen",
          message: "debug_load_fen: room missing or FEN invalid.",
        });
        return;
      }

      const room = roomManager.getRoom(payload.roomId);
      if (!room) return;
      io.to(payload.roomId).emit(SocketEvents.GAME_STATE_SYNC, {
        room: roomManager.toRoomInfo(room),
        state: roomManager.getState(payload.roomId),
      });
    });

    // --- Heartbeat ----------------------------------------------------------
    // Pure RTT probe: ack immediately with the server clock so the client can
    // estimate latency and clock skew on shaky cross-border links.
    socket.on(SocketEvents.HEARTBEAT, (_clientSentAt, ack) => {
      ack(Date.now());
    });

    // --- Disconnect ---------------------------------------------------------
    // The seat is kept (for reconnection); we only flip presence to false and
    // tell the room so opponents can show a "disconnected" state.
    socket.on("disconnect", () => {
      const { room, color } = roomManager.markDisconnected(socket.id);
      if (room && color) {
        io.to(room.id).emit(SocketEvents.PLAYER_DISCONNECTED, {
          color,
          name: roomManager.nameOf(room, color),
          connected: false,
          room: roomManager.toRoomInfo(room),
        });
      }
    });
  });
}
