import { randomUUID, createHash } from "node:crypto";
import { homedir } from "node:os";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import {
  AGENT_UPDATE_CHECK_INTERVAL_MS,
  AGENT_VERSION,
} from "@nexus/shared";
import { protectSecret, unprotectSecret } from "./dpapi.js";

dotenv.config();

export interface AgentConfig {
  deviceId: string;
  secret: string;
  name: string;
  remoteControlEnabled: boolean;
  startupWithWindows: boolean;
  backendUrl: string;
  dashboardUrl: string;
  updateUrl: string | null;
  updateCheckIntervalMs: number;
  localPort: number;
  statusIntervalMs: number;
  paired: boolean;
  version: string;
}

export const APP_DATA_DIR = join(
  process.env.APPDATA ?? join(homedir(), ".nexus"),
  "NexusControl"
);
export const CONFIG_PATH = join(APP_DATA_DIR, "config.json");
export const QR_PATH = join(APP_DATA_DIR, "pairing.json");

// Resolved from the module location so it stays correct whether the agent is
// launched from a terminal or auto-started by Windows (no cwd dependency).
export const AGENT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..");

// When packaged into a single EXE (pkg), resources ship next to the binary
// instead of being embedded in the snapshot so PowerShell can still read them.
export const INSTALL_DIR = (process as unknown as { pkg?: string }).pkg
  ? dirname(process.execPath)
  : AGENT_DIR;
export const TRAY_SCRIPT_PATH = join(INSTALL_DIR, "resources", "tray.ps1");

const DEFAULTS: Omit<AgentConfig, "deviceId" | "secret"> = {
  name: `PC-${randomUUID().slice(0, 4).toUpperCase()}`,
  remoteControlEnabled: true,
  startupWithWindows: false,
  backendUrl: process.env.NEXUS_BACKEND_URL ?? "",
  dashboardUrl: process.env.NEXUS_DASHBOARD_URL ?? "",
  updateUrl: process.env.NEXUS_UPDATE_URL ?? null,
  updateCheckIntervalMs: Number(
    process.env.NEXUS_UPDATE_INTERVAL ?? AGENT_UPDATE_CHECK_INTERVAL_MS
  ),
  localPort: Number(process.env.NEXUS_LOCAL_PORT ?? 9787),
  statusIntervalMs: Number(process.env.NEXUS_STATUS_INTERVAL ?? 5000),
  paired: false,
  version: AGENT_VERSION,
};

function envOverrides(): Partial<AgentConfig> {
  const patch: Partial<AgentConfig> = {};
  if (process.env.NEXUS_BACKEND_URL) patch.backendUrl = process.env.NEXUS_BACKEND_URL;
  if (process.env.NEXUS_DASHBOARD_URL) patch.dashboardUrl = process.env.NEXUS_DASHBOARD_URL;
  if (process.env.NEXUS_UPDATE_URL) patch.updateUrl = process.env.NEXUS_UPDATE_URL;
  return patch;
}

export async function loadConfig(): Promise<AgentConfig> {
  // First launch: no config file exists yet. The agent must start with Windows
  // so the user never has to launch it manually after installing.
  const firstRun = !existsSync(CONFIG_PATH);

  let raw: Partial<AgentConfig> = {};
  if (!firstRun) {
    try {
      raw = JSON.parse(readFileSync(CONFIG_PATH, "utf-8")) as Partial<AgentConfig>;
    } catch {
      raw = {};
    }
  }

  const config: AgentConfig = {
    deviceId: randomUUID(),
    secret: randomUUID().replace(/-/g, ""),
    ...DEFAULTS,
    ...raw,
    ...envOverrides(),
    ...(firstRun ? { startupWithWindows: true } : {}),
    version: AGENT_VERSION,
  };

  // Migrate legacy plaintext secrets to DPAPI-encrypted storage.
  if (config.secret.startsWith("enc:")) {
    config.secret = await unprotectSecret(config.secret);
  } else {
    await saveConfig(config);
  }

  return config;
}

export async function saveConfig(config: AgentConfig): Promise<void> {
  if (!existsSync(APP_DATA_DIR)) mkdirSync(APP_DATA_DIR, { recursive: true });
  const stored: AgentConfig = {
    ...config,
    secret: await protectSecret(config.secret),
  };
  writeFileSync(CONFIG_PATH, JSON.stringify(stored, null, 2));
}

export function secretHash(secret: string): string {
  return createHash("sha256").update(secret).digest("hex");
}
