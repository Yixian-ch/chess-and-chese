"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import PlayerBar from "@/components/game/PlayerBar";
import MoveHistory from "@/components/game/MoveHistory";
import GameStatus from "@/components/game/GameStatus";
import { useSocket } from "@/hooks/useSocket";
import type { ConnectionStatus } from "@/hooks/useSocket";
import { useGameState } from "@/hooks/useGameState";
import { useReconnect } from "@/hooks/useReconnect";
import { SocketEvents, type Role } from "@/lib/socket/events";
import type { PlayerColor, PlayerInfo } from "@/lib/chess/types";
import { audio } from "@/lib/audio/engine";
import { cn } from "@/lib/utils/cn";

/**
 * STEP 2 — real online, multi-device play.
 * The board is now driven entirely by the server's authoritative state: the
 * three hooks below open the shared socket, mirror the room's snapshot, and
 * recover after a network drop. The visual layout is unchanged from the local
 * demo — only the STATE SOURCE moved off-device, so every client viewing the
 * same room sees the same game.
 */

// Persisted-id storage keys. We keep a stable per-browser identity so the
// server can hand the same seat back after a reload or a reconnect.
const CLIENT_ID_KEY = "cc:clientId";
const NAME_KEY = "cc:name";

// Dev-only starting positions reachable via ?debug=<name> on the room URL, so
// late-game features (promotion picker, game-over, rematch) can be tested
// without playing a full game. `promo`: both sides one push from promoting.
// `mate`: white mates in one with Ra8.
const DEBUG_POSITIONS: Record<string, string> = {
  promo: "8/P6k/8/8/8/8/p6K/8 w - - 0 1",
  mate: "6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1",
};

// The 3D plaza board is WebGL and client-only; while its chunk loads we hold
// the square slot so the layout doesn't jump.
const GameBoard3D = dynamic(
  () => import("@/components/monument/GameBoard3D"),
  {
    ssr: false,
    loading: () => <div className="aspect-square w-full" />,
  }
);

/**
 * Builds a stand-in PlayerInfo for an unoccupied seat so PlayerBar always has
 * something to render. The local player sees "You" before anyone else joins;
 * the empty opposite seat reads "Waiting…" until an opponent claims it.
 */
function placeholderPlayer(color: PlayerColor, youAre: PlayerColor): PlayerInfo {
  return {
    id: "",
    name: color === youAre ? "You" : "Waiting…",
    color,
    connected: false,
  };
}

export default function RoomPage({ params }: { params: { roomId: string } }) {
  const { roomId } = params;

  // clientId must be SSR-safe: the server renders with "" (no localStorage),
  // then the effect below promotes it to a persisted UUID on the client. We
  // gate the join on a non-empty value so we never claim a seat as "".
  const [clientId, setClientId] = useState("");
  const [name, setName] = useState("Guest");
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    setReducedMotion(
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }, []);

  useEffect(() => {
    let id = localStorage.getItem(CLIENT_ID_KEY);
    if (!id) {
      id =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `cc-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      localStorage.setItem(CLIENT_ID_KEY, id);
    }
    setClientId(id);
    setName(localStorage.getItem(NAME_KEY) ?? "Guest");
  }, []);

  const { socket, status, latency } = useSocket();
  const { state, room, role, makeMove, requestSync, requestRematch, lastError } = useGameState(
    socket,
    { roomId, clientId, name }
  );
  const { reconnecting } = useReconnect(socket, requestSync);

  // Dev-only: ?debug=promo|mate (or a raw ?fen=…) rewrites the room's position
  // once we're joined, then strips the param so a reload doesn't re-reset.
  // The server ignores the event in production; this guard just avoids noise.
  useEffect(() => {
    if (process.env.NODE_ENV === "production" || !socket || !room) return;
    const params = new URLSearchParams(window.location.search);
    const fen = params.get("fen") ?? DEBUG_POSITIONS[params.get("debug") ?? ""];
    if (!fen) return;
    socket.emit(SocketEvents.DEBUG_LOAD_FEN, { roomId, fen });
    const url = new URL(window.location.href);
    url.searchParams.delete("fen");
    url.searchParams.delete("debug");
    window.history.replaceState(null, "", url);
  }, [socket, room, roomId]);

  // Spectators always watch from White's side; players see their own colour at
  // the bottom. `orientation` is the only piece of state that stays local —
  // flipping the board must never touch the synced game.
  const [flipped, setFlipped] = useState(false);
  const baseOrientation: PlayerColor = role === "b" ? "b" : "w";
  const orientation: PlayerColor = flipped
    ? baseOrientation === "w"
      ? "b"
      : "w"
    : baseOrientation;

  const youAre: PlayerColor = role === "b" ? "b" : "w";
  const opponent: PlayerColor = youAre === "w" ? "b" : "w";

  // The board is read-only unless it's genuinely our turn on a live game we're
  // seated in. Any other condition (spectating, game over, offline, not our
  // turn) locks interaction so we can't desync from the authoritative state.
  const boardDisabled =
    state.result.isOver ||
    role === "spectator" ||
    status !== "connected" ||
    state.turn !== role;

  const youPlayer = room?.players[youAre] ?? placeholderPlayer(youAre, youAre);
  const opponentPlayer =
    room?.players[opponent] ?? placeholderPlayer(opponent, youAre);

  // Ambient music + sfx switch — engine state lives outside React.
  const soundOn = useSyncExternalStore(
    audio.subscribe,
    audio.isEnabled,
    () => true
  );

  const sidebar = useMemo(
    () => (
      <div className="flex min-h-0 flex-1 flex-col gap-4">
        <GameStatus state={state} youAre={youAre} />
        <MoveHistory history={state.history} className="min-h-0 flex-1" />
        <Controls
          onFlip={() => setFlipped((f) => !f)}
          onResync={requestSync}
          onRematch={requestRematch}
          soundOn={soundOn}
          onToggleSound={() => audio.setEnabled(!soundOn)}
          isGameOver={state.result.isOver}
          isPlayer={role !== "spectator"}
        />
      </div>
    ),
    [state, youAre, requestSync, soundOn]
  );

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-6xl flex-col px-4 py-4 sm:px-6 lg:py-8">
      <Header
        roomId={roomId}
        status={status}
        latency={latency}
        reconnecting={reconnecting}
      />

      <RoleBadge role={role} />

      {/* lg+: split screen (board | sidebar). Below: single stacked column. */}
      <div className="mt-4 flex flex-1 flex-col gap-6 lg:mt-6 lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-8">
        {/* Board column */}
        <section className="relative flex flex-col gap-3">
          <PlayerBar
            player={opponentPlayer}
            captured={state.captured[opponent]}
            advantage={opponent === "w" ? state.captured.advantage : -state.captured.advantage}
            isActive={state.turn === opponent && !state.result.isOver}
          />

          <div className="relative">
            <GameBoard3D
              fen={state.fen}
              orientation={orientation}
              myColor={role === "w" || role === "b" ? role : null}
              disabled={boardDisabled}
              onMove={makeMove}
              reducedMotion={reducedMotion}
            />

            {/* Subtle overlay while the socket is re-establishing — the board
                stays visible but un-interactive until authoritative sync lands. */}
            {reconnecting && (
              <div className="absolute inset-0 z-10 flex items-center justify-center rounded-2xl bg-ink-950/60 backdrop-blur-sm">
                <span className="glass px-4 py-2 text-sm font-semibold text-sand-200">
                  Reconnecting…
                </span>
              </div>
            )}
          </div>

          <PlayerBar
            player={youPlayer}
            captured={state.captured[youAre]}
            advantage={youAre === "w" ? state.captured.advantage : -state.captured.advantage}
            isActive={state.turn === youAre && !state.result.isOver}
          />

          {/* On mobile the status + controls live under the board. */}
          <div className="flex flex-col gap-4 lg:hidden">{sidebar}</div>
        </section>

        {/* Desktop sidebar */}
        <aside className="hidden min-h-0 lg:flex lg:h-[640px] lg:flex-col">{sidebar}</aside>
      </div>

      {/* Transient error surface for rejected moves / server errors. */}
      {lastError && <ErrorToast message={lastError} />}
    </main>
  );
}

/**
 * Header now carries a live connection indicator instead of the old static
 * "local demo" subtitle: the coloured dot + label tells players at a glance
 * whether their moves are actually reaching the server.
 */
function Header({
  roomId,
  status,
  latency,
  reconnecting,
}: {
  roomId: string;
  status: ConnectionStatus;
  latency: number | null;
  reconnecting: boolean;
}) {
  const indicator = connectionLabel(status, latency, reconnecting);

  return (
    <header className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-2.5">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-accent to-coral text-lg text-ink-950 shadow-glow">
          ♟
        </div>
        <div className="leading-tight">
          <h1 className="font-display text-base uppercase tracking-[0.22em] text-sand-100">
            Chess &amp; Chese
          </h1>
          <p className="flex items-center gap-1.5 text-[11px] text-sand-500">
            <span className={cn("h-1.5 w-1.5 rounded-full", indicator.dot)} />
            {indicator.text}
          </p>
        </div>
      </div>
      <div className="glass flex items-center gap-2 px-3 py-1.5">
        <span className="font-display text-[11px] uppercase tracking-[0.2em] text-sand-500">
          Room
        </span>
        <code className="font-mono text-sm font-semibold text-accent-glow">{roomId}</code>
      </div>
    </header>
  );
}

/**
 * Maps the raw connection status into a coloured dot + human label. Reconnecting
 * takes priority over the socket's own status because it's the state players
 * most need reassurance about after a drop.
 */
function connectionLabel(
  status: ConnectionStatus,
  latency: number | null,
  reconnecting: boolean
): { dot: string; text: string } {
  if (reconnecting || status === "reconnecting") {
    return { dot: "bg-accent animate-pulse", text: "Reconnecting…" };
  }
  if (status === "connected") {
    return {
      dot: "bg-aqua-bright",
      text: latency != null ? `Connected · ${latency}ms` : "Connected",
    };
  }
  if (status === "connecting") {
    return { dot: "bg-accent animate-pulse", text: "Connecting…" };
  }
  return { dot: "bg-coral", text: "Offline" };
}

/**
 * Tells the viewer how the server seated them. Spectators especially need this:
 * their board is locked, and without a badge a locked board reads as a bug.
 */
function RoleBadge({ role }: { role: Role }) {
  const label =
    role === "spectator"
      ? "Spectating"
      : role === "w"
        ? "Playing as White"
        : "Playing as Black";

  return (
    <div className="mt-3 flex">
      <span
        className={cn(
          "glass inline-flex items-center gap-1.5 px-2.5 py-1 font-display text-[11px] uppercase tracking-[0.18em]",
          role === "spectator" ? "text-sand-400" : "text-accent-glow"
        )}
      >
        {label}
      </span>
    </div>
  );
}

/**
 * In synced online play the old Undo/New actions would silently desync a
 * client from the authoritative game, so they're gone. Flip stays (it's purely
 * local) and Resync lets a player force-pull the server's truth if anything
 * ever looks stale.
 */
function Controls({
  onFlip,
  onResync,
  onRematch,
  soundOn,
  onToggleSound,
  isGameOver,
  isPlayer,
}: {
  onFlip: () => void;
  onResync: () => void;
  onRematch: () => void;
  soundOn: boolean;
  onToggleSound: () => void;
  isGameOver: boolean;
  isPlayer: boolean;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-3 gap-2">
        <ControlButton label="Flip" onClick={onFlip} icon="⇅" />
        <ControlButton
          label={soundOn ? "Sound" : "Muted"}
          onClick={onToggleSound}
          icon={soundOn ? "♪" : "∅"}
        />
        <ControlButton label="Resync" onClick={onResync} icon="⟳" variant="accent" />
      </div>
      {isGameOver && isPlayer && (
        <ControlButton
          label="Rematch"
          onClick={onRematch}
          icon="↻"
          variant="accent"
        />
      )}
    </div>
  );
}

function ControlButton({
  label,
  icon,
  onClick,
  disabled,
  variant = "default",
}: {
  label: string;
  icon: string;
  onClick: () => void;
  disabled?: boolean;
  variant?: "default" | "accent";
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "glass flex flex-col items-center gap-0.5 py-2.5 text-xs font-semibold transition-all active:scale-95",
        "disabled:cursor-not-allowed disabled:opacity-40",
        variant === "accent"
          ? "bg-accent/20 text-accent-glow hover:bg-accent/30"
          : "text-sand-300 hover:bg-sand-100/[0.07]"
      )}
    >
      <span className="text-base leading-none">{icon}</span>
      {label}
    </button>
  );
}

/**
 * Small fixed banner for the most recent rejected-move / server error. It keys
 * off the message so a fresh error re-triggers the entrance animation even if
 * the previous one is still on screen.
 */
function ErrorToast({ message }: { message: string }) {
  return (
    <div
      key={message}
      className="glass animate-fade-in-up pointer-events-none fixed inset-x-0 bottom-4 z-50 mx-auto flex w-fit max-w-[90%] items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium text-coral-bright ring-1 ring-coral/40"
    >
      <span className="text-base leading-none">⚠</span>
      {message}
    </div>
  );
}
