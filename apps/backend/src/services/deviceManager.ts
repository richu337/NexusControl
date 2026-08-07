import { randomUUID, createHash } from "node:crypto";
import type { Socket } from "socket.io";
import type { DeviceInfo, DeviceSummary, SystemStats } from "@nexus/shared";
import {
  AGENT_TO_SERVER,
  SERVER_TO_AGENT,
  CLIENT_EVENTS,
  FIREBASE_COLLECTIONS,
  OFFLINE_THRESHOLD_MS,
} from "@nexus/shared";
import { db } from "../config/firebase.js";
import { env } from "../config/env.js";
import { logger } from "./logger.js";

export interface AgentConnection {
  deviceId: string;
  socket: Socket;
  secret: string;
  authenticated: boolean;
  ownerId: string | null;
  deviceInfo: Partial<DeviceInfo>;
  connectedAt: number;
  lastSeen: number;
  markedOffline: boolean;
}

export interface PendingPair {
  code: string;
  deviceId: string;
  secret: string;
  deviceInfo: Partial<DeviceInfo>;
  socket: Socket;
  announcedAt: number;
}

export interface WebClient {
  socket: Socket;
  uid: string;
  joinedAt: number;
}

function hashSecret(secret: string): string {
  return createHash("sha256").update(secret).digest("hex");
}

/**
 * Registry of live socket connections for both Windows agents and web clients.
 * Owns pairing approval and in-memory status so reads are cheap and real-time.
 */
export class DeviceManager {
  private agents = new Map<string, AgentConnection>();
  private pendingPairs = new Map<string, PendingPair>();
  private webClients = new Map<string, WebClient>();

  // ---------- Web client tracking ----------
  registerWebClient(socket: Socket, uid: string): void {
    this.webClients.set(socket.id, { socket, uid, joinedAt: Date.now() });
  }

  unregisterWebClient(socket: Socket): void {
    this.webClients.delete(socket.id);
  }

  ownerSockets(uid: string): Socket[] {
    const out: Socket[] = [];
    for (const client of this.webClients.values()) {
      if (client.uid === uid) out.push(client.socket);
    }
    return out;
  }

  pushToOwner(uid: string, event: string, payload: unknown): void {
    for (const socket of this.ownerSockets(uid)) {
      socket.emit(event, payload);
    }
  }

  // ---------- Agent tracking ----------
  getAgent(deviceId: string): AgentConnection | undefined {
    return this.agents.get(deviceId);
  }

  isAuthenticated(deviceId: string): boolean {
    const agent = this.agents.get(deviceId);
    return agent?.authenticated === true;
  }

  sendToDevice(deviceId: string, event: string, payload: unknown): boolean {
    const agent = this.agents.get(deviceId);
    if (!agent || !agent.authenticated) return false;
    agent.socket.emit(event, payload);
    return true;
  }

  /**
   * Handles an agent announcing itself on connect. Two paths:
   *  - Owned device with a valid secret -> authenticated immediately.
   *  - Unknown/new device -> registered as a pending pair, awaiting user approval.
   */
  async handleAgentAnnounce(socket: Socket, payload: unknown): Promise<{ ok: boolean; message: string }> {
    const data = (payload ?? {}) as {
      deviceId?: string;
      secret?: string;
      code?: string;
      deviceInfo?: Partial<DeviceInfo>;
    };

    const deviceId = data.deviceId?.toString().trim();
    const secret = data.secret?.toString();
    const code = data.code?.toString().trim() ?? this.generatePairCode();
    const deviceInfo = data.deviceInfo ?? {};

    if (!deviceId || !secret) {
      return { ok: false, message: "deviceId and secret are required" };
    }

    // 1) Known device: verify secret against Firestore.
    const doc = await db().collection(FIREBASE_COLLECTIONS.DEVICES).doc(deviceId).get();
    if (doc.exists) {
      const data = doc.data();
      const storedHash = data?.secretHash as string | undefined;
      const ownerId = (data?.ownerId as string | undefined) ?? null;
      if (!ownerId || !storedHash || storedHash !== hashSecret(secret)) {
        return { ok: false, message: "Device secret verification failed" };
      }
      const connection: AgentConnection = {
        deviceId,
        socket,
        secret,
        authenticated: true,
        ownerId,
        deviceInfo,
        connectedAt: Date.now(),
        lastSeen: Date.now(),
        markedOffline: false,
      };
      this.agents.set(deviceId, connection);
      await this.markOnline(deviceId, true, Date.now());
      logger.info("Agent authenticated", { deviceId, ownerId });
      return { ok: true, message: "authenticated" };
    }

    // 2) Unknown device: store as pending pairing.
    const existing = this.pendingPairs.get(code);
    if (existing) {
      // Replace the stale pending entry for the same device.
      existing.socket.emit(AGENT_TO_SERVER.PAIR_RESPONSE, {
        approved: false,
        message: "pairing superseded",
      });
    }
    this.pendingPairs.set(code, {
      code,
      deviceId,
      secret,
      deviceInfo,
      socket,
      announcedAt: Date.now(),
    });

    // Rotate the code if the device re-announces with a stale code still pending.
    const entry = this.pendingPairs.get(code)!;
    logger.info("Agent awaiting pairing", { deviceId, code });
    socket.emit(SERVER_TO_AGENT.PAIR_REQUEST, {
      deviceId,
      code,
      status: "pending",
      expiresInMs: 5 * 60_000,
    });

    void entry;
    return { ok: true, message: "pending_pairing" };
  }

  /** Approves a pending pairing for the owner; persists the device in Firestore. */
  async approvePairing(code: string, ownerId: string): Promise<DeviceSummary | null> {
    const pending = this.pendingPairs.get(code);
    if (!pending) return null;

    const deviceId = pending.deviceId;
    const now = Date.now();
    const info = pending.deviceInfo;
    const device: DeviceInfo = {
      id: deviceId,
      name: info.name ?? "My Computer",
      type: info.type ?? "unknown",
      os: info.os ?? "unknown",
      osVersion: info.osVersion ?? null,
      version: info.version ?? "1.0.0",
      ipAddress: info.ipAddress ?? null,
      macAddress: info.macAddress ?? null,
      hostname: info.hostname ?? null,
      pairedAt: now,
      lastSeen: now,
      online: true,
      favorite: false,
      group: null,
      nickname: null,
      remoteControlEnabled: true,
      stats: {
        cpu: null,
        cpuModel: null,
        ramUsed: null,
        ramTotal: null,
        diskUsed: null,
        diskTotal: null,
        battery: null,
        batteryCharging: null,
        network: null,
        networkType: null,
        uptime: null,
        lastUpdated: null,
      },
    };

    await db()
      .collection(FIREBASE_COLLECTIONS.DEVICES)
      .doc(deviceId)
      .set({ ...device, ownerId, secretHash: hashSecret(pending.secret) });

    this.pendingPairs.delete(code);

    // Upgrade the socket to an authenticated agent.
    this.agents.set(deviceId, {
      deviceId,
      socket: pending.socket,
      secret: pending.secret,
      authenticated: true,
      ownerId,
      deviceInfo: pending.deviceInfo,
      connectedAt: Date.now(),
      lastSeen: Date.now(),
      markedOffline: false,
    });

    pending.socket.emit(AGENT_TO_SERVER.PAIR_RESPONSE, {
      approved: true,
      deviceId,
    });

    return device;
  }

  getPendingPair(code: string): PendingPair | undefined {
    return this.pendingPairs.get(code);
  }

  generatePairCode(): string {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    return code;
  }

  /** Generates the QR payload the agent shows and the dashboard scans. */
  static qrPayload(deviceId: string, secret: string, code: string): string {
    return JSON.stringify({
      v: 1,
      app: "nexus-control",
      deviceId,
      secret,
      code,
    });
  }

  async updateStatus(deviceId: string, stats: SystemStats): Promise<void> {
    const agent = this.agents.get(deviceId);
    if (!agent) return;

    const now = Date.now();
    agent.lastSeen = now;
    agent.markedOffline = false;
    await db()
      .collection(FIREBASE_COLLECTIONS.DEVICES)
      .doc(deviceId)
      .update({
        "stats.cpu": stats.cpu,
        "stats.cpuModel": stats.cpuModel,
        "stats.ramUsed": stats.ramUsed,
        "stats.ramTotal": stats.ramTotal,
        "stats.diskUsed": stats.diskUsed,
        "stats.diskTotal": stats.diskTotal,
        "stats.battery": stats.battery,
        "stats.batteryCharging": stats.batteryCharging,
        "stats.network": stats.network,
        "stats.networkType": stats.networkType,
        "stats.uptime": stats.uptime,
        "stats.lastUpdated": now,
        lastSeen: now,
        online: true,
        ipAddress: stats.network ?? agent.deviceInfo.ipAddress ?? null,
      })
      .catch((err) => logger.warn("Failed to persist status", { deviceId, error: (err as Error).message }));

    if (agent.ownerId) {
      this.pushToOwner(agent.ownerId, CLIENT_EVENTS.DEVICE_STATUS, {
        deviceId,
        stats,
        online: true,
        lastSeen: now,
      });
    }
  }

  async markOnline(deviceId: string, online: boolean, at: number): Promise<void> {
    const agent = this.agents.get(deviceId);
    const ownerId = agent?.ownerId ?? null;
    if (agent) agent.lastSeen = at;
    await db()
      .collection(FIREBASE_COLLECTIONS.DEVICES)
      .doc(deviceId)
      .update({ online, lastSeen: at })
      .catch(() => undefined);
    if (ownerId) {
      this.pushToOwner(ownerId, CLIENT_EVENTS.DEVICE_STATUS, { deviceId, online, lastSeen: at });
    }
  }

  disconnectAgent(socketId: string): void {
    for (const [deviceId, agent] of this.agents) {
      if (agent.socket.id === socketId) {
        this.agents.delete(deviceId);
        void this.markOnline(deviceId, false, Date.now());
        logger.info("Agent disconnected", { deviceId });
        return;
      }
    }
  }

  private watchdogTimer: NodeJS.Timeout | null = null;

  /**
   * Marks devices offline when their heartbeat stops arriving. Handles abrupt
   * disconnects (laptop sleep, network loss) where a socket close event never
   * fires. Starts on first call and keeps running for the process lifetime.
   */
  startWatchdog(): void {
    if (this.watchdogTimer) return;
    const threshold = Math.max(env.offlineThresholdMs, 5_000);
    this.watchdogTimer = setInterval(() => {
      const now = Date.now();
      for (const [deviceId, agent] of this.agents) {
        if (now - agent.lastSeen > threshold && !agent.markedOffline) {
          agent.markedOffline = true;
          void this.markOnline(deviceId, false, now);
          logger.warn("Agent heartbeat expired, marking offline", { deviceId });
        }
      }
    }, threshold);
    this.watchdogTimer.unref?.();
  }

  stopWatchdog(): void {
    if (this.watchdogTimer) {
      clearInterval(this.watchdogTimer);
      this.watchdogTimer = null;
    }
  }

  removePending(socketId: string): void {
    for (const [code, pending] of this.pendingPairs) {
      if (pending.socket.id === socketId) this.pendingPairs.delete(code);
    }
  }

  deviceStats(deviceId: string): DeviceSummary | null {
    const agent = this.agents.get(deviceId);
    if (!agent) return null;
    return {
      id: deviceId,
      name: agent.deviceInfo.name ?? "Unknown",
      type: agent.deviceInfo.type ?? "unknown",
      os: agent.deviceInfo.os ?? "unknown",
      version: agent.deviceInfo.version ?? "1.0.0",
      ipAddress: agent.deviceInfo.ipAddress ?? null,
      lastSeen: Date.now(),
      online: true,
      favorite: false,
      group: null,
      nickname: null,
      stats: {},
    };
  }
}

export const deviceManager = new DeviceManager();
export const agentSecretIsValid = (secret: string): boolean =>
  secret === env.agentAuthSecret;
export const newDeviceId = (): string => randomUUID();
