import { createServer, type Server } from "node:http";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { TRAY_SCRIPT_PATH } from "./config.js";
import { logger } from "./logger.js";

export interface TrayState {
  deviceId: string;
  paired: boolean;
  connected: boolean;
  connectionState: "connecting" | "connected" | "offline";
  remoteControlEnabled: boolean;
  pairingCode: string;
  backendUrl: string;
  dashboardUrl: string;
  version: string;
}

export interface TrayController {
  state: () => TrayState;
  setRemoteEnabled: (enabled: boolean) => void;
  restart: () => void;
  checkUpdate: () => void;
  shutdown: () => void;
}

/**
 * Exposes a tiny localhost HTTP API used by the PowerShell tray icon:
 *   GET  /status       -> current state
 *   GET  /settings     -> dashboard URL for "Open Settings"
 *   POST /enable       -> enable remote control
 *   POST /disable      -> disable remote control
 *   POST /restart      -> restart the agent process
 *   POST /check-update -> run an update check now
 *   POST /quit         -> exit the agent process
 *   GET  /qr           -> pairing payload for the tray menu
 */
export function startTrayServer(port: number, controller: TrayController): Server {
  const server = createServer((req, res) => {
    res.setHeader("Content-Type", "application/json");
    const url = new URL(req.url ?? "/", `http://127.0.0.1:${port}`);

    const send = (code: number, body: unknown) => {
      res.statusCode = code;
      res.end(JSON.stringify(body));
    };

    if (req.method === "GET" && url.pathname === "/status") {
      send(200, controller.state());
      return;
    }
    if (req.method === "GET" && url.pathname === "/qr") {
      send(200, { pairingCode: controller.state().pairingCode, deviceId: controller.state().deviceId });
      return;
    }
    if (req.method === "GET" && url.pathname === "/settings") {
      send(200, { dashboardUrl: controller.state().dashboardUrl });
      return;
    }
    if (req.method === "POST" && (url.pathname === "/enable" || url.pathname === "/disable")) {
      const enabled = url.pathname === "/enable";
      controller.setRemoteEnabled(enabled);
      logger.info("Remote control toggled via tray", { enabled });
      send(200, { ok: true, remoteControlEnabled: enabled });
      return;
    }
    if (req.method === "POST" && url.pathname === "/restart") {
      send(200, { ok: true });
      setTimeout(() => controller.restart(), 300);
      return;
    }
    if (req.method === "POST" && url.pathname === "/check-update") {
      controller.checkUpdate();
      send(200, { ok: true });
      return;
    }
    if (req.method === "POST" && url.pathname === "/quit") {
      send(200, { ok: true });
      setTimeout(() => controller.shutdown(), 300);
      return;
    }
    send(404, { error: "Not found" });
  });

  server.listen(port, "127.0.0.1", () => {
    logger.info(`Tray control server listening on http://127.0.0.1:${port}`);
  });

  return server;
}

/** Spawns the PowerShell WPF tray icon as a detached child process. */
export function spawnTray(port: number): void {
  if (!existsSync(TRAY_SCRIPT_PATH)) {
    logger.warn("Tray script not found, skipping tray icon", { path: TRAY_SCRIPT_PATH });
    return;
  }
  const args = [
    "-NoProfile",
    "-NonInteractive",
    "-ExecutionPolicy",
    "Bypass",
    "-File",
    TRAY_SCRIPT_PATH,
    "-Port",
    String(port),
  ];
  const child = spawn("powershell.exe", args, {
    detached: true,
    stdio: "ignore",
    windowsHide: true,
  });
  child.unref();
  logger.info("Spawned tray helper");
}
