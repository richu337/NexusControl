import { io, type Socket } from "socket.io-client";
import {
  AGENT_TO_SERVER,
  SERVER_TO_AGENT,
  DEFAULT_STREAM_FPS,
  DEFAULT_STREAM_QUALITY,
  AGENT_VERSION,
  RECONNECT,
  type DeviceInfo,
} from "@nexus/shared";
import type { AgentConfig } from "./config.js";
import { logger } from "./logger.js";
import { collectStats, type CollectedStats } from "./system.js";
import {
  executeCommand,
  handleFileDownload,
  handleFileList,
  handleFileOperate,
  setStreamState,
} from "./executor.js";

export interface ConnectionDeps {
  config: AgentConfig;
  onPairCode: (code: string) => void;
  onRemoteToggle: (enabled: boolean) => void;
}

export type ConnectionState = "connecting" | "connected" | "offline";

export class AgentConnection {
  private socket: Socket | null = null;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private statusTimer: NodeJS.Timeout | null = null;
  private frameId = 0;
  private pairingCode = "";
  private connected = false;
  private lastAttemptAt = 0;

  constructor(private deps: ConnectionDeps) {
    this.pairingCode = String(Math.floor(100000 + Math.random() * 900000));
    this.deps.onPairCode(this.pairingCode);
  }

  connect(): void {
    this.socket = io(this.deps.config.backendUrl, {
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: RECONNECT.maxAttempts,
      reconnectionDelay: RECONNECT.baseDelayMs,
      reconnectionDelayMax: RECONNECT.maxDelayMs,
      timeout: RECONNECT.timeoutMs,
    });

    const s = this.socket;

    s.on("connect", () => {
      this.connected = true;
      this.lastAttemptAt = Date.now();
      logger.info("Connected to backend");
      void this.announce();
    });

    s.on("disconnect", (reason) => {
      this.connected = false;
      logger.warn("Disconnected from backend", { reason });
    });

    s.on("connect_error", (err) => {
      this.lastAttemptAt = Date.now();
      logger.warn("Backend connection error", { error: err.message });
    });

    // Every background retry re-marks us as actively connecting so the tray
    // shows "Connecting..." instead of a stale state.
    s.on("reconnect_attempt", (attempt) => {
      this.lastAttemptAt = Date.now();
      logger.info("Reconnection attempt", { attempt });
    });

    // ---------- pairing ----------
    s.on(SERVER_TO_AGENT.PAIR_REQUEST, (payload: { code?: string; expiresInMs?: number }) => {
      if (payload.code) {
        this.pairingCode = payload.code;
        this.deps.onPairCode(payload.code);
      }
      logger.info("Awaiting pairing approval", { code: this.pairingCode });
    });

    s.on(AGENT_TO_SERVER.PAIR_RESPONSE, (payload: { approved: boolean; deviceId?: string }) => {
      if (payload.approved) {
        logger.info("Pairing approved");
        this.deps.config.paired = true;
        this.deps.onRemoteToggle(this.deps.config.remoteControlEnabled);
      } else {
        logger.warn("Pairing rejected by user");
      }
    });

    // ---------- commands ----------
    s.on(SERVER_TO_AGENT.COMMAND, (payload: { commandId: string; command: Parameters<typeof executeCommand>[0] }) => {
      void this.handleCommand(payload.commandId, payload.command);
    });

    // ---------- file events ----------
    s.on("server:file_list", (payload: { path: string | null; requestId: string }) => {
      void (async () => {
        try {
          const files = await handleFileList(payload.path);
          this.socket?.emit(AGENT_TO_SERVER.FILE_LIST, {
            deviceId: this.deps.config.deviceId,
            requestId: payload.requestId,
            path: payload.path,
            files,
          });
        } catch (err) {
          this.socket?.emit(AGENT_TO_SERVER.FILE_LIST, {
            deviceId: this.deps.config.deviceId,
            requestId: payload.requestId,
            error: (err as Error).message,
          });
        }
      })();
    });

    s.on("server:file_operate", (payload: { operation: string; path: string; target?: string; query?: string }) => {
      void (async () => {
        try {
          await handleFileOperate(payload.operation, payload.path, payload.target, payload.query);
          this.socket?.emit(AGENT_TO_SERVER.FILE_LIST, {
            deviceId: this.deps.config.deviceId,
            ok: true,
          });
        } catch (err) {
          this.socket?.emit(AGENT_TO_SERVER.FILE_LIST, {
            deviceId: this.deps.config.deviceId,
            ok: false,
            error: (err as Error).message,
          });
        }
      })();
    });

    s.on("server:file_download", (payload: { path: string; requestId: string }) => {
      void (async () => {
        try {
          const data = await handleFileDownload(payload.path);
          this.socket?.emit(AGENT_TO_SERVER.FILE_READ, {
            deviceId: this.deps.config.deviceId,
            requestId: payload.requestId,
            path: payload.path,
            ...data,
          });
        } catch (err) {
          this.socket?.emit(AGENT_TO_SERVER.FILE_READ, {
            deviceId: this.deps.config.deviceId,
            requestId: payload.requestId,
            error: (err as Error).message,
          });
        }
      })();
    });

    s.on("server:file_upload", (payload: { fileName: string; uploadId: string; destDir: string; base64: string }) => {
      void (async () => {
        try {
          const { writeFileFromBase64 } = await import("./commands/files.js");
          this.socket?.emit(AGENT_TO_SERVER.FILE_UPLOAD_PROGRESS, {
            deviceId: this.deps.config.deviceId,
            uploadId: payload.uploadId,
            transferredBytes: Math.floor(payload.base64.length * 0.75),
          });
          const dest = await writeFileFromBase64(payload.destDir, payload.fileName, payload.base64);
          this.socket?.emit(AGENT_TO_SERVER.FILE_UPLOAD_DONE, {
            deviceId: this.deps.config.deviceId,
            uploadId: payload.uploadId,
            success: true,
            dest,
          });
        } catch (err) {
          this.socket?.emit(AGENT_TO_SERVER.FILE_UPLOAD_DONE, {
            deviceId: this.deps.config.deviceId,
            uploadId: payload.uploadId,
            success: false,
            error: (err as Error).message,
          });
        }
      })();
    });

    // ---------- clipboard sync ----------
    s.on(SERVER_TO_AGENT.CLIPBOARD_SYNC, (payload: { action: "read" | "write"; text?: string }) => {
      void (async () => {
        if (payload.action === "write" && payload.text !== undefined) {
          const { writeClipboard } = await import("./commands/clipboard.js");
          await writeClipboard(payload.text);
          return;
        }
        const { readClipboardJson } = await import("./commands/clipboard.js");
        const text = await readClipboardJson();
        this.socket?.emit(AGENT_TO_SERVER.CLIPBOARD, {
          deviceId: this.deps.config.deviceId,
          text,
        });
      })();
    });

    // ---------- screen streaming ----------
    s.on(SERVER_TO_AGENT.SCREEN_STREAM_REQUEST, (payload: { active?: boolean; quality?: number; fps?: number }) => {
      void setStreamState(
        payload.active ?? false,
        payload.quality ?? DEFAULT_STREAM_QUALITY,
        payload.fps ?? DEFAULT_STREAM_FPS,
        (frame) => {
          this.socket?.emit(AGENT_TO_SERVER.SCREEN_STREAM, {
            deviceId: this.deps.config.deviceId,
            frameId: ++this.frameId,
            base64: frame.base64,
            timestamp: frame.timestamp,
          });
        }
      );
    });

    this.startStatusReporting();
  }

  private async announce(): Promise<void> {
    let deviceInfo: Partial<DeviceInfo>;
    try {
      const stats = await collectStats();
      deviceInfo = {
        name: this.deps.config.name,
        type: "laptop",
        os: "windows",
        osVersion: stats.osVersion,
        version: AGENT_VERSION,
        ipAddress: stats.ipAddress,
        macAddress: stats.macAddress,
        hostname: stats.hostname,
        remoteControlEnabled: this.deps.config.remoteControlEnabled,
      };
    } catch {
      deviceInfo = {
        name: this.deps.config.name,
        type: "laptop",
        os: "windows",
        version: AGENT_VERSION,
        remoteControlEnabled: this.deps.config.remoteControlEnabled,
      };
    }
    this.socket?.emit(
      "agent:announce",
      {
        deviceId: this.deps.config.deviceId,
        secret: this.deps.config.secret,
        code: this.pairingCode,
        deviceInfo,
      },
      (response: { ok: boolean; message: string }) => {
        logger.info("Announce response", response);
        if (response.message === "pending_pairing") {
          this.deps.onPairCode(this.pairingCode);
        }
      }
    );
  }

  private async handleCommand(commandId: string, command: Parameters<typeof executeCommand>[0]): Promise<void> {
    if (!this.deps.config.remoteControlEnabled) {
      this.socket?.emit(AGENT_TO_SERVER.COMMAND_RESULT, {
        deviceId: this.deps.config.deviceId,
        commandId,
        success: false,
        error: "Remote control is disabled on this device",
      });
      return;
    }
    try {
      const data = await executeCommand(command, {
        socket: this.socket!,
        deviceId: this.deps.config.deviceId,
        remoteControlEnabled: this.deps.config.remoteControlEnabled,
      });
      if (command.kind === "screen" && command.command.action === "capture") {
        // Screenshots are pushed via the dedicated event so the client can render them live.
        const img = data as { screenshot: { base64: string; mimeType: string } } | null;
        if (img) {
          this.socket?.emit(AGENT_TO_SERVER.SCREENSHOT, {
            deviceId: this.deps.config.deviceId,
            base64: img.screenshot.base64,
            mimeType: img.screenshot.mimeType,
            capturedAt: Date.now(),
          });
        }
      }
      this.socket?.emit(AGENT_TO_SERVER.COMMAND_RESULT, {
        deviceId: this.deps.config.deviceId,
        commandId,
        success: true,
        data,
      });
    } catch (err) {
      this.socket?.emit(AGENT_TO_SERVER.COMMAND_RESULT, {
        deviceId: this.deps.config.deviceId,
        commandId,
        success: false,
        error: (err as Error).message,
      });
    }
  }

  private startStatusReporting(): void {
    this.statusTimer = setInterval(() => {
      void (async () => {
        try {
          const stats = await collectStats();
          this.socket?.emit(AGENT_TO_SERVER.SYSTEM_STATUS, {
            deviceId: this.deps.config.deviceId,
            stats: {
              cpu: stats.cpu,
              cpuModel: stats.cpuModel,
              ramUsed: stats.ramUsed,
              ramTotal: stats.ramTotal,
              diskUsed: stats.diskUsed,
              diskTotal: stats.diskTotal,
              battery: stats.battery,
              batteryCharging: stats.batteryCharging,
              network: stats.network,
              networkType: stats.networkType,
              uptime: stats.uptime,
            },
            online: true,
            lastSeen: Date.now(),
          } as import("@nexus/shared").SystemStatusPayload);
        } catch (err) {
          logger.warn("Status collection failed", { error: (err as Error).message });
        }
      })();
    }, this.deps.config.statusIntervalMs);
  }

  setRemoteEnabled(enabled: boolean): void {
    this.deps.config.remoteControlEnabled = enabled;
  }

  getPairingCode(): string {
    return this.pairingCode;
  }

  isConnected(): boolean {
    return this.connected;
  }

  /**
   * Reports the connection state for the tray indicator:
   *  - "connected"  -> live Socket.IO connection to the backend
   *  - "connecting" -> an attempt is in flight right now (or just finished, so
   *                    we stay on "Connecting..." briefly instead of flickering)
   *  - "offline"    -> not connected, waiting on the exponential backoff retry
   */
  getConnectionState(): ConnectionState {
    const s = this.socket;
    if (!s) return "connecting";
    if (s.connected) return "connected";
    if (s.active || Date.now() - this.lastAttemptAt < 5_000) return "connecting";
    return "offline";
  }

  dispose(): void {
    this.socket?.disconnect();
    if (this.statusTimer) clearInterval(this.statusTimer);
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
  }
}

export type { CollectedStats };
