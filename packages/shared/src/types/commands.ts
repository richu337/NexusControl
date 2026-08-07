export type QuickAction =
  | "shutdown"
  | "restart"
  | "sleep"
  | "hibernate"
  | "lock"
  | "logout";

export type MouseButton = "left" | "right" | "middle";

export interface MouseMoveCommand {
  type: "move";
  x: number;
  y: number;
  screenWidth?: number;
  screenHeight?: number;
  sensitivity?: number;
}

export interface MouseClickCommand {
  type: "click";
  button: MouseButton;
  action: "down" | "up" | "click" | "double";
  x?: number;
  y?: number;
}

export interface MouseScrollCommand {
  type: "scroll";
  dx: number;
  dy: number;
}

export interface MouseDragCommand {
  type: "drag";
  from: { x: number; y: number };
  to: { x: number; y: number };
}

export type MouseCommand =
  | MouseMoveCommand
  | MouseClickCommand
  | MouseScrollCommand
  | MouseDragCommand;

export type KeyModifier = "ctrl" | "alt" | "shift" | "meta" | "win";

export interface KeyboardCommand {
  type: "text" | "key" | "shortcut";
  text?: string;
  key?: string;
  modifiers?: KeyModifier[];
  keyCode?: number;
}

export interface MediaCommand {
  action: "playpause" | "next" | "previous" | "volume_up" | "volume_down" | "mute";
  value?: number;
}

export interface BrowserCommand {
  action: "open_url" | "open_browser";
  url?: string;
}

export interface ProcessInfo {
  pid: number;
  name: string;
  windowTitle: string | null;
  cpu: number | null;
  memoryMB: number | null;
}

export interface AppCommand {
  action: "list" | "launch" | "close" | "kill";
  pid?: number;
  path?: string;
}

export interface ScreenCommand {
  action: "capture" | "stream_start" | "stream_stop" | "stream_config";
  quality?: number;
  fps?: number;
  region?: string;
}

export interface WakeCommand {
  macAddress: string;
}

export type ControlCommand =
  | { kind: "quick_action"; action: QuickAction }
  | { kind: "mouse"; command: MouseCommand }
  | { kind: "keyboard"; command: KeyboardCommand }
  | { kind: "media"; command: MediaCommand }
  | { kind: "browser"; command: BrowserCommand }
  | { kind: "app"; command: AppCommand }
  | { kind: "screen"; command: ScreenCommand }
  | { kind: "wake"; command: WakeCommand }
  | { kind: "clipboard_read" }
  | { kind: "clipboard_write"; text: string };

export interface CommandResult {
  success: boolean;
  error?: string;
  data?: unknown;
}

export interface SentCommand {
  id: string;
  deviceId: string;
  ownerId: string;
  command: ControlCommand;
  status: "queued" | "sent" | "executing" | "completed" | "failed" | "cancelled";
  requestedAt: number;
  completedAt: number | null;
  result?: CommandResult;
}
