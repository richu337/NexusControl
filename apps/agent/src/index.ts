#!/usr/bin/env node
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  AGENT_DIR,
  APP_DATA_DIR,
  INSTALL_DIR,
  QR_PATH,
  loadConfig,
  saveConfig,
  type AgentConfig,
} from "./config.js";
import { AgentConnection } from "./connection.js";
import { logger } from "./logger.js";
import { setStartupWithWindows } from "./autostart.js";
import { startTrayServer, spawnTray, type TrayState } from "./tray.js";
import { checkForUpdate } from "./updater.js";
import { acquireSingleInstance, releaseSingleInstance } from "./singleInstance.js";

let connection: AgentConnection | null = null;
let shuttingDown = false;

function writePairingFile(code: string): void {
  const payload = {
    app: "nexus-control",
    pairingCode: code,
    deviceId: config.deviceId,
    expiresInMs: 5 * 60_000,
    updatedAt: Date.now(),
  };
  if (!existsSync(APP_DATA_DIR)) {
    mkdirSync(APP_DATA_DIR, { recursive: true });
  }
  writeFileSync(QR_PATH, JSON.stringify(payload, null, 2));
  logger.info("Pairing file updated");
}

let config: AgentConfig;
let trayState: TrayState;

function relaunch(): void {
  const isPackaged = Boolean((process as unknown as { pkg?: string }).pkg);
  const args = isPackaged ? [] : [join(AGENT_DIR, "dist", "index.js")];
  const child = spawn(process.execPath, args, {
    detached: true,
    stdio: "ignore",
    windowsHide: true,
  });
  child.unref();
  logger.info("Relaunching agent", { exe: process.execPath, packaged: isPackaged });
}

const controller = {
  state: () => trayState,
  setRemoteEnabled: (enabled: boolean) => {
    config.remoteControlEnabled = enabled;
    void saveConfig(config);
    trayState = { ...trayState, remoteControlEnabled: enabled };
    connection?.setRemoteEnabled(enabled);
  },
  restart: () => {
    relaunch();
    shutdown(0);
  },
  checkUpdate: () => {
    void checkForUpdate(config.updateUrl ?? "", () => shutdown(0));
  },
  shutdown: () => shutdown(0),
};

function shutdown(code: number): void {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info("Shutting down agent");
  connection?.dispose();
  releaseSingleInstance();
  process.exit(code);
}

async function main(): Promise<void> {
  if (!acquireSingleInstance()) {
    logger.info("Single-instance lock held by another process; exiting.");
    process.exit(0);
  }

  config = await loadConfig();
  logger.info("Nexus Control agent starting", {
    deviceId: config.deviceId,
    backend: config.backendUrl,
    version: config.version,
  });

  // Apply startup preference on first run. In dev the launcher is node + the
  // compiled entrypoint; in packaged mode it is the EXE itself.
  if (config.startupWithWindows) {
    const launcher = process.execPath;
    const scriptPath = join(AGENT_DIR, "dist", "index.js");
    setStartupWithWindows(true, launcher, scriptPath, INSTALL_DIR);
  }

  trayState = {
    deviceId: config.deviceId,
    paired: config.paired,
    connected: false,
    connectionState: "connecting",
    remoteControlEnabled: config.remoteControlEnabled,
    pairingCode: "",
    backendUrl: config.backendUrl,
    dashboardUrl: config.dashboardUrl,
    version: config.version,
  };

  connection = new AgentConnection({
    config,
    onPairCode: (code) => {
      trayState = { ...trayState, pairingCode: code };
      writePairingFile(code);
    },
    onRemoteToggle: () => {
      trayState = { ...trayState, paired: config.paired, remoteControlEnabled: config.remoteControlEnabled };
    },
  });
  connection.connect();

  // Local control server for the tray helper.
  startTrayServer(config.localPort, controller);
  spawnTray(config.localPort);

  // Automatic update checks: on boot, then periodically.
  void checkForUpdate(config.updateUrl ?? "", () => shutdown(0));
  setInterval(() => {
    void checkForUpdate(config.updateUrl ?? "", () => shutdown(0));
  }, config.updateCheckIntervalMs);

  const graceful = ["SIGINT", "SIGTERM", "SIGHUP"];
  for (const signal of graceful) {
    process.on(signal, () => shutdown(0));
  }

  // Heartbeat for the local tray: reflect connectivity.
  setInterval(() => {
    trayState = {
      ...trayState,
      connected: connection?.isConnected() ?? false,
      connectionState: connection?.getConnectionState() ?? "offline",
      paired: config.paired,
    };
  }, 5_000);
}

main().catch((err) => {
  logger.error("Fatal startup error", { error: (err as Error).message, stack: (err as Error).stack });
  process.exit(1);
});
