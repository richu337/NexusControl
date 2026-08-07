import type { Server as HttpServer } from "node:http";
import { Server, type Socket } from "socket.io";
import {
  AGENT_TO_SERVER,
  CLIENT_EVENTS,
  SERVER_TO_AGENT,
  type ClipboardPayload,
  type CommandResultPayload,
  type ScreenStreamPayload,
  type ScreenshotPayload,
  type SystemStatusPayload,
} from "@nexus/shared";
import { auth, db } from "../config/firebase.js";
import { FIREBASE_COLLECTIONS } from "@nexus/shared";
import { env } from "../config/env.js";
import { logger } from "../services/logger.js";
import { deviceManager } from "../services/deviceManager.js";
import { commandService } from "../services/commandService.js";
import { notifyUser } from "../services/notificationService.js";

const MAX_FRAME_SIZE = 3 * 1024 * 1024;

export function initSocket(server: HttpServer): Server {
  const io = new Server(server, {
    cors: { origin: env.corsOrigins, credentials: true },
    maxHttpBufferSize: MAX_FRAME_SIZE,
  });

  // Mark agents offline when their heartbeat stops arriving.
  deviceManager.startWatchdog();

  io.on("connection", (socket) => {
    socket.on("error", (err) => logger.warn("Socket error", { id: socket.id, error: (err as Error).message }));

    // ---- WEB CLIENT ----
    socket.on("client:hello", async (payload: { token?: string }, ack?: (r: { ok: boolean }) => void) => {
      try {
        const token = payload?.token;
        if (!token) throw new Error("missing token");
        const decoded = await auth().verifyIdToken(token);
        deviceManager.registerWebClient(socket, decoded.uid);
        socket.data.uid = decoded.uid;
        socket.data.role = "web";
        socket.join(`user:${decoded.uid}`);
        logger.info("Web client connected", { uid: decoded.uid, socket: socket.id });
        ack?.({ ok: true });
      } catch (err) {
        logger.warn("Web client auth failed", { error: (err as Error).message });
        ack?.({ ok: false });
        socket.disconnect(true);
      }
    });

    // ---- AGENT ----
    socket.on("agent:announce", async (payload: unknown, ack?: (r: { ok: boolean; message: string }) => void) => {
      const result = await deviceManager.handleAgentAnnounce(socket, payload);
      if (result.ok && result.message === "authenticated") {
        socket.data.role = "agent";
        socket.data.deviceId = (payload as { deviceId?: string }).deviceId;
      }
      ack?.(result);
    });

    socket.on(AGENT_TO_SERVER.SYSTEM_STATUS, (payload: SystemStatusPayload) => {
      if (socket.data.role !== "agent") return;
      void deviceManager.updateStatus(payload.deviceId, payload.stats);
    });

    socket.on(AGENT_TO_SERVER.COMMAND_RESULT, (payload: CommandResultPayload) => {
      if (socket.data.role !== "agent") return;
      void commandService.resolveResult(payload);
    });

    socket.on(AGENT_TO_SERVER.SCREENSHOT, (payload: ScreenshotPayload) => {
      if (socket.data.role !== "agent") return;
      const agent = deviceManager.getAgent(payload.deviceId);
      if (!agent?.ownerId) return;
      deviceManager.pushToOwner(agent.ownerId, CLIENT_EVENTS.SCREENSHOT, payload);
      void notifyUser(agent.ownerId, {
        title: "Screenshot ready",
        body: `A screenshot was captured from your device.`,
        type: "screenshot",
        deviceId: payload.deviceId,
      });
    });

    socket.on(AGENT_TO_SERVER.SCREEN_STREAM, (payload: ScreenStreamPayload) => {
      if (socket.data.role !== "agent") return;
      const agent = deviceManager.getAgent(payload.deviceId);
      if (!agent?.ownerId) return;
      deviceManager.pushToOwner(agent.ownerId, CLIENT_EVENTS.SCREEN_STREAM, payload);
    });

    socket.on(AGENT_TO_SERVER.CLIPBOARD, (payload: ClipboardPayload) => {
      if (socket.data.role !== "agent") return;
      const agent = deviceManager.getAgent(payload.deviceId);
      if (!agent?.ownerId) return;
      deviceManager.pushToOwner(agent.ownerId, CLIENT_EVENTS.CLIPBOARD, payload);
    });

    socket.on("agent:pair_status", (payload: { deviceId: string; approved: boolean }) => {
      if (socket.data.role !== "agent") return;
      const agent = deviceManager.getAgent(payload.deviceId);
      if (!agent?.ownerId) return;
      deviceManager.pushToOwner(agent.ownerId, CLIENT_EVENTS.NOTIFICATION, {
        title: payload.approved ? "Pairing approved" : "Pairing rejected",
        body: `Device ${agent.deviceInfo.name ?? "Unknown"}`,
        type: "pairing",
        deviceId: payload.deviceId,
      });
    });

    socket.on(AGENT_TO_SERVER.PROCESS_LIST, (payload: { deviceId: string; processes: unknown[] }) => {
      if (socket.data.role !== "agent") return;
      const agent = deviceManager.getAgent(payload.deviceId);
      if (!agent?.ownerId) return;
      deviceManager.pushToOwner(agent.ownerId, "client:process_list", payload);
    });

    socket.on(AGENT_TO_SERVER.FILE_LIST, (payload: unknown) => {
      if (socket.data.role !== "agent") return;
      const deviceId = (payload as { deviceId: string }).deviceId;
      const agent = deviceManager.getAgent(deviceId);
      if (!agent?.ownerId) return;
      deviceManager.pushToOwner(agent.ownerId, "client:file_list", payload);
    });

    socket.on(AGENT_TO_SERVER.FILE_READ, (payload: unknown) => {
      if (socket.data.role !== "agent") return;
      const deviceId = (payload as { deviceId: string }).deviceId;
      const agent = deviceManager.getAgent(deviceId);
      if (!agent?.ownerId) return;
      deviceManager.pushToOwner(agent.ownerId, "client:file_download", payload);
    });

    socket.on(AGENT_TO_SERVER.FILE_UPLOAD_PROGRESS, (payload: unknown) => {
      if (socket.data.role !== "agent") return;
      const deviceId = (payload as { deviceId: string }).deviceId;
      const agent = deviceManager.getAgent(deviceId);
      if (!agent?.ownerId) return;
      deviceManager.pushToOwner(agent.ownerId, CLIENT_EVENTS.FILE_PROGRESS, payload);
    });

    socket.on(AGENT_TO_SERVER.FILE_UPLOAD_DONE, (payload: unknown) => {
      if (socket.data.role !== "agent") return;
      const deviceId = (payload as { deviceId: string }).deviceId;
      const agent = deviceManager.getAgent(deviceId);
      if (!agent?.ownerId) return;
      deviceManager.pushToOwner(agent.ownerId, "client:file_upload_done", payload);
    });

    socket.on(AGENT_TO_SERVER.WAKE_RESPONSE, (payload: unknown) => {
      if (socket.data.role !== "agent") return;
      const deviceId = (payload as { deviceId: string }).deviceId;
      const agent = deviceManager.getAgent(deviceId);
      if (!agent?.ownerId) return;
      deviceManager.pushToOwner(agent.ownerId, "client:wake_response", payload);
    });

    // Forward a stream request to an agent so it stops sending frames.
    socket.on(CLIENT_EVENTS.SCREEN_STREAM_END, (payload: { deviceId: string }) => {
      const uid = socket.data.uid;
      if (!uid) return;
      deviceManager.sendToDevice(payload.deviceId, SERVER_TO_AGENT.SCREEN_STREAM_REQUEST, {
        active: false,
      });
    });

    // Web client requests a clipboard read from the agent.
    socket.on("client:clipboard_read", (payload: { deviceId: string }) => {
      const uid = socket.data.uid;
      if (!uid) return;
      deviceManager.sendToDevice(payload.deviceId, SERVER_TO_AGENT.CLIPBOARD_SYNC, {
        action: "read",
      });
    });

    // Web client pushes clipboard text to the agent.
    socket.on("client:clipboard_write", (payload: { deviceId: string; text: string }) => {
      const uid = socket.data.uid;
      if (!uid) return;
      deviceManager.sendToDevice(payload.deviceId, SERVER_TO_AGENT.CLIPBOARD_SYNC, {
        action: "write",
        text: payload.text,
      });
    });

    socket.on("disconnect", () => {
      if (socket.data.role === "web") {
        deviceManager.unregisterWebClient(socket);
      }
      if (socket.data.role === "agent") {
        deviceManager.disconnectAgent(socket.id);
      }
      deviceManager.removePending(socket.id);
    });
  });

  return io;
}
