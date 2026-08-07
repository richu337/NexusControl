import type { ControlCommand } from "@nexus/shared";
import { executeQuickAction } from "./commands/quickActions.js";
import { executeMouse } from "./commands/mouse.js";
import { executeKeyboard } from "./commands/keyboard.js";
import { executeMedia } from "./commands/media.js";
import { executeBrowser } from "./commands/browser.js";
import { executeApp, listProcesses } from "./commands/apps.js";
import { captureScreen, startStreaming } from "./commands/screen.js";
import { readClipboardJson, writeClipboard } from "./commands/clipboard.js";
import { listFiles, operateFile, readFileBase64 } from "./commands/files.js";

export type CommandResultData =
  | { screenshot: { base64: string; mimeType: string } }
  | { clipboard: { text: string } }
  | { processes: unknown[] }
  | { files: unknown }
  | { app: unknown };

export interface ExecutionContext {
  socket: import("socket.io-client").Socket;
  deviceId: string;
  remoteControlEnabled: boolean;
}

/**
 * Executes a control command from the backend. Returns a result payload to
 * send back as the command result.
 */
export async function executeCommand(
  command: ControlCommand,
  ctx: ExecutionContext
): Promise<CommandResultData | null> {
  switch (command.kind) {
    case "quick_action":
      await executeQuickAction(command.action);
      return null;

    case "mouse":
      await executeMouse(command.command);
      return null;

    case "keyboard":
      await executeKeyboard(command.command);
      return null;

    case "media":
      await executeMedia(command.command);
      return null;

    case "browser":
      await executeBrowser(command.command);
      return null;

    case "app":
      if (command.command.action === "list") {
        const processes = await listProcesses();
        ctx.socket.emit("agent:process_list", { deviceId: ctx.deviceId, processes });
        return { processes };
      }
      await executeApp(command.command);
      return null;

    case "screen":
      if (command.command.action === "capture") {
        const img = await captureScreen(command.command.quality ?? 70);
        return { screenshot: { base64: img.base64, mimeType: img.mimeType } };
      }
      return null;

    case "wake":
      // Wake is handled at the backend/registry layer; nothing to do on a running agent.
      return null;

    case "clipboard_read": {
      const text = await readClipboardJson();
      return { clipboard: { text } };
    }

    case "clipboard_write":
      await writeClipboard(command.text);
      return null;
  }
}

export async function handleFileList(path: string | null): Promise<unknown> {
  return listFiles(path);
}

export async function handleFileOperate(op: string, path: string, target?: string, query?: string): Promise<void> {
  await operateFile(op, path, target, query);
}

export async function handleFileDownload(path: string): Promise<{ base64: string; sizeBytes: number }> {
  const result = await readFileBase64(path);
  return { base64: result.base64, sizeBytes: result.sizeBytes };
}

/** Static reference so the connection layer can stop an active stream. */
export let activeStream: { stop: () => void } | null = null;

export async function setStreamState(active: boolean, quality = 60, fps = 10, onFrame: (f: { base64: string; timestamp: number }) => void): Promise<void> {
  if (!active) {
    activeStream?.stop();
    activeStream = null;
    return;
  }
  if (activeStream) return;
  activeStream = await startStreaming({ quality, fps, onFrame });
}
