export interface SocketEvent<T = unknown> {
  payload: T;
  timestamp: number;
}

/** Events sent from the agent to the backend. */
export const AGENT_TO_SERVER = {
  SYSTEM_STATUS: "agent:system_status",
  COMMAND_RESULT: "agent:command_result",
  SCREENSHOT: "agent:screenshot",
  SCREEN_STREAM: "agent:screen_stream",
  CLIPBOARD: "agent:clipboard",
  PROCESS_LIST: "agent:process_list",
  FILE_LIST: "agent:file_list",
  FILE_READ: "agent:file_read",
  FILE_UPLOAD_PROGRESS: "agent:file_upload_progress",
  FILE_UPLOAD_DONE: "agent:file_upload_done",
  PAIR_RESPONSE: "agent:pair_response",
  DEVICE_INFO: "agent:device_info",
  WAKE_RESPONSE: "agent:wake_response",
} as const;

/** Events sent from the backend to the agent. */
export const SERVER_TO_AGENT = {
  REGISTER: "server:register",
  COMMAND: "server:command",
  PAIR_REQUEST: "server:pair_request",
  CLIPBOARD_SYNC: "server:clipboard_sync",
  SCREEN_STREAM_REQUEST: "server:screen_stream_request",
} as const;

/** Events between the web client and the backend. */
export const CLIENT_EVENTS = {
  DEVICE_STATUS: "client:device_status",
  COMMAND_STATUS: "client:command_status",
  ACTIVITY: "client:activity",
  NOTIFICATION: "client:notification",
  SCREENSHOT: "client:screenshot",
  SCREEN_STREAM: "client:screen_stream",
  SCREEN_STREAM_END: "client:screen_stream_end",
  CLIPBOARD: "client:clipboard",
  FILE_PROGRESS: "client:file_progress",
} as const;

export interface SystemStatusPayload {
  deviceId: string;
  stats: {
    cpu: number;
    cpuModel: string | null;
    ramUsed: number;
    ramTotal: number;
    diskUsed: number;
    diskTotal: number;
    battery: number | null;
    batteryCharging: boolean | null;
    network: string | null;
    networkType: string | null;
    uptime: number;
  };
  online: boolean;
  lastSeen: number;
}

export interface CommandResultPayload {
  deviceId: string;
  commandId: string;
  success: boolean;
  error?: string;
  data?: unknown;
}

export interface ScreenshotPayload {
  deviceId: string;
  base64: string;
  mimeType: string;
  capturedAt: number;
}

export interface ScreenStreamPayload {
  deviceId: string;
  frameId: number;
  base64: string;
  timestamp: number;
}

export interface ClipboardPayload {
  deviceId: string;
  text: string;
}
