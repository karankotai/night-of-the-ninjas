import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Client, type Room } from "@colyseus/sdk";
import type { ClientMessage, PrivateState, PublicState } from "@notn/shared";

const SERVER_URL: string = import.meta.env.VITE_SERVER_URL ?? "ws://localhost:2567";
const ROOM_NAME = "ninja";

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
        setError(message || `Connection error (${code})`);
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
        setError((err as Error).message);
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
        setError((err as Error).message);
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
