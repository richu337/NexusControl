import { io, type Socket } from "socket.io-client";
import { getAuth } from "firebase/auth";
import { CLIENT_EVENTS, RECONNECT } from "@nexus/shared";

// Production builds must set VITE_SOCKET_URL to the deployed backend
// (e.g. https://nexus-backend.onrender.com). No localhost default here.
const SOCKET_URL = import.meta.env.VITE_SOCKET_URL ?? "";

type EventMap = Record<string, (payload: unknown) => void>;

let socket: Socket | null = null;
const listeners = new Map<string, Set<(payload: unknown) => void>>();

function ensureSocket(): Socket {
  if (socket) return socket;

  socket = io(SOCKET_URL, {
    transports: ["websocket", "polling"],
    reconnection: true,
    reconnectionAttempts: RECONNECT.maxAttempts,
    reconnectionDelay: RECONNECT.baseDelayMs,
    reconnectionDelayMax: RECONNECT.maxDelayMs,
    timeout: RECONNECT.timeoutMs,
  });

  for (const [event, handlers] of listeners) {
    for (const handler of handlers) {
      socket.on(event, handler);
    }
  }

  socket.on("connect", () => {
    void authenticate();
  });

  socket.on("connect_error", (err) => {
    console.warn("[socket] connect_error", err.message);
  });

  return socket;
}

async function authenticate(): Promise<void> {
  const auth = getAuth();
  const token = await auth.currentUser?.getIdToken().catch(() => null);
  if (!token || !socket) return;
  socket.emit("client:hello", { token }, (res: { ok: boolean }) => {
    if (!res.ok) socket?.disconnect();
  });
}

export function initSocket(): Socket {
  return ensureSocket();
}

/** Forces the socket to reconnect (used when the network comes back). */
export function reconnectSocket(): void {
  if (!socket) return;
  if (socket.disconnected) socket.connect();
  else {
    socket.disconnect();
    socket.connect();
  }
}

export function onSocketEvent<T = unknown>(event: string, handler: (payload: T) => void): () => void {
  const socketInstance = ensureSocket();
  if (!listeners.has(event)) listeners.set(event, new Set());
  listeners.get(event)!.add(handler as (payload: unknown) => void);
  socketInstance.on(event, handler as (payload: unknown) => void);
  return () => {
    listeners.get(event)?.delete(handler as (payload: unknown) => void);
    socketInstance.off(event, handler as (payload: unknown) => void);
  };
}

export function emitSocketEvent(event: string, payload: unknown, ack?: (res: unknown) => void): void {
  const s = ensureSocket();
  if (ack) s.emit(event, payload, ack);
  else s.emit(event, payload);
}

export function socketReady(): boolean {
  return socket?.connected ?? false;
}

export type { EventMap };
export { CLIENT_EVENTS };
