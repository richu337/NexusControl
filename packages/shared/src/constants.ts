export const APP_NAME = "Nexus Control";
export const APP_VERSION = "1.0.0";
export const AGENT_VERSION = "1.0.0";

export const DEFAULT_PORT = 8787;

/** Agent registers/authenticates with the backend using a shared secret. */
export const AGENT_AUTH_HEADER = "x-nexus-agent-secret";

/** Number of seconds before an agent is considered offline. */
export const OFFLINE_THRESHOLD_MS = 15_000;

/** How often the agent reports system status (ms). */
export const STATUS_REPORT_INTERVAL_MS = 5_000;

/**
 * Reconnection policy shared by the agent, the web dashboard and the Android
 * app. Exponential backoff: delay starts at baseDelayMs and doubles up to
 * maxDelayMs, retrying forever.
 */
export const RECONNECT = {
  baseDelayMs: 1_000,
  maxDelayMs: 30_000,
  maxAttempts: Number.POSITIVE_INFINITY,
  timeoutMs: 15_000,
} as const;

/** How often the agent checks for a newer build (ms). */
export const AGENT_UPDATE_CHECK_INTERVAL_MS = 4 * 60 * 60 * 1_000;

/** Relative path of the auto-update manifest on the static host. */
export const AGENT_UPDATE_MANIFEST_PATH = "nexus-update.json";

/** Pairing code TTL (ms). */
export const PAIRING_CODE_TTL_MS = 5 * 60_000;

/** Default live-stream quality (1-100). */
export const DEFAULT_STREAM_QUALITY = 60;
export const DEFAULT_STREAM_FPS = 10;

export const QUICK_ACTIONS: {
  id: string;
  label: string;
  command: "shutdown" | "restart" | "sleep" | "hibernate" | "lock" | "logout";
  icon: string;
  danger: boolean;
}[] = [
  { id: "shutdown", label: "Shutdown", command: "shutdown", icon: "power", danger: true },
  { id: "restart", label: "Restart", command: "restart", icon: "restart", danger: true },
  { id: "sleep", label: "Sleep", command: "sleep", icon: "moon", danger: false },
  { id: "hibernate", label: "Hibernate", command: "hibernate", icon: "zzz", danger: false },
  { id: "lock", label: "Lock", command: "lock", icon: "lock", danger: false },
  { id: "logout", label: "Log Out", command: "logout", icon: "logout", danger: true },
];

export const KEYBOARD_SHORTCUTS: { id: string; label: string; keys: string[] }[] = [
  { id: "copy", label: "Copy", keys: ["ctrl", "c"] },
  { id: "paste", label: "Paste", keys: ["ctrl", "v"] },
  { id: "cut", label: "Cut", keys: ["ctrl", "x"] },
  { id: "undo", label: "Undo", keys: ["ctrl", "z"] },
  { id: "select_all", label: "Select All", keys: ["ctrl", "a"] },
  { id: "alt_tab", label: "Switch App", keys: ["alt", "tab"] },
  { id: "close", label: "Close Window", keys: ["alt", "f4"] },
  { id: "show_desktop", label: "Show Desktop", keys: ["win", "d"] },
  { id: "file_explorer", label: "File Explorer", keys: ["win", "e"] },
  { id: "task_manager", label: "Task Manager", keys: ["ctrl", "shift", "esc"] },
];

export const FIREBASE_COLLECTIONS = {
  USERS: "users",
  DEVICES: "devices",
  PAIR_REQUESTS: "pairRequests",
  ACTIVITY_LOGS: "activityLogs",
  NOTIFICATIONS: "notifications",
  SESSIONS: "sessions",
  COMMANDS: "commands",
  SCREENSHOTS: "screenshots",
  FILE_TRANSFERS: "fileTransfers",
} as const;

export const STORAGE_PATHS = {
  SCREENSHOTS: "screenshots",
  UPLOADS: "uploads",
} as const;

export function storagePathScreenshot(deviceId: string, fileId: string): string {
  return `${STORAGE_PATHS.SCREENSHOTS}/${deviceId}/${fileId}.jpg`;
}

export function storagePathUpload(deviceId: string, name: string): string {
  return `${STORAGE_PATHS.UPLOADS}/${deviceId}/${name}`;
}
