import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Client, type Room } from "@colyseus/sdk";
import type { ClientMessage, PrivateState, PublicState } from "@notn/shared";

const ROOM_NAME = "ninja";

/**
 * Where the game server lives.
 *
 * - Set `VITE_SERVER_URL` (e.g. `wss://my-server.onrender.com`) for a split
 *   deploy — Vercel frontend + the server hosted somewhere else.
 * - Leave it unset to talk to the *same origin* that served the page. That is
 *   what you want when the server also serves the built client, and it means a
 *   same-origin deploy needs no configuration at all.
 * - In local dev the fallback is the dev server on port 2567.
 */
function resolveServerUrl(): string {
  const configured = (import.meta.env.VITE_SERVER_URL as string | undefined)?.trim();
  const pageIsHttps = typeof window !== "undefined" && window.location.protocol === "https:";

  if (configured) {
    const trimmed = configured.replace(/\/+$/, "");
    // An HTTPS page is not allowed to open a plain `ws://` socket — the browser
    // blocks it as mixed content, which looks like the server being down.
    if (pageIsHttps && trimmed.startsWith("ws://")) {
      return `wss://${trimmed.slice("ws://".length)}`;
    }
    return trimmed;
  }

  if (import.meta.env.DEV) return "ws://localhost:2567";
  return typeof window !== "undefined" ? window.location.origin : "ws://localhost:2567";
}

const SERVER_URL = resolveServerUrl();

/** Turn transport errors into something a player can act on. */
function describeError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (/not found|no rooms? |invalid room/i.test(raw)) {
    return "No room with that code. Check the 4 letters with your host, or create a new room.";
  }
  if (/econnrefused|enotfound|getaddrinfo|failed to connect|websocket|timeout|econnreset/i.test(raw)) {
    return `Could not reach the game server at ${SERVER_URL}. If you are the host, double-check the server is running and that VITE_SERVER_URL points at it.`;
  }
  return raw;
}

export type Status = "idle" | "connecting" | "connected" | "error";

export interface Toast {
  id: number;
  kind: "info" | "error" | "success";
  text: string;
}

/**
 * Manages the single Colyseus connection for this tab:
 *  - create / join a room,
 *  - stream the `public` and `private` snapshots into React state,
 *  - surface `toast` errors,
 *  - send typed `ClientMessage` actions.
 *
 * All game rules live on the server; this hook only transports state.
 */
export function useGame() {
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);
  const [pub, setPub] = useState<PublicState | null>(null);
  const [priv, setPriv] = useState<PrivateState | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const roomRef = useRef<Room | null>(null);
  const toastSeq = useRef(0);

  const pushToast = useCallback((kind: Toast["kind"], text: string) => {
    const id = ++toastSeq.current;
    setToasts((prev) => [...prev, { id, kind, text }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 4500);
  }, []);

  const attach = useCallback(
    (room: Room) => {
      roomRef.current = room;
      setSessionId(room.sessionId);
      room.onMessage<PublicState>("public", (m) => setPub(m));
      room.onMessage<PrivateState>("private", (m) => setPriv(m));
      room.onMessage<{ kind: Toast["kind"]; text: string }>("toast", (m) =>
        pushToast(m.kind, m.text),
      );
      room.onError((code, message) => {
        setStatus("error");
        setError(describeError(message || `Connection error (${code})`));
      });
      room.onLeave(() => {
        setStatus((s) => (s === "error" ? s : "idle"));
        roomRef.current = null;
        setPub(null);
        setPriv(null);
      });
      setStatus("connected");
      setError(null);
    },
    [pushToast],
  );

  const createRoom = useCallback(
    async (name: string) => {
      setStatus("connecting");
      setError(null);
      try {
        const client = new Client(SERVER_URL);
        const room = await client.create(ROOM_NAME, { name });
        attach(room);
      } catch (err) {
        setStatus("error");
        setError(describeError(err));
      }
    },
    [attach],
  );

  const joinRoom = useCallback(
    async (code: string, name: string) => {
      setStatus("connecting");
      setError(null);
      try {
        const client = new Client(SERVER_URL);
        const room = await client.joinById(code.trim().toUpperCase(), { name });
        attach(room);
      } catch (err) {
        setStatus("error");
        setError(describeError(err));
      }
    },
    [attach],
  );

  const send = useCallback((msg: ClientMessage) => {
    roomRef.current?.send("action", msg);
  }, []);

  const leave = useCallback(() => {
    const room = roomRef.current;
    roomRef.current = null;
    setPub(null);
    setPriv(null);
    setSessionId(null);
    setStatus("idle");
    setError(null);
    void room?.leave();
  }, []);

  // Drop the socket if the component unmounts.
  useEffect(() => {
    return () => {
      void roomRef.current?.leave();
    };
  }, []);

  const selfSeat = priv?.seat ?? null;

  return useMemo(
    () => ({
      status,
      error,
      pub,
      priv,
      sessionId,
      selfSeat,
      toasts,
      createRoom,
      joinRoom,
      send,
      leave,
    }),
    [status, error, pub, priv, sessionId, selfSeat, toasts, createRoom, joinRoom, send, leave],
  );
}

export type GameApi = ReturnType<typeof useGame>;
