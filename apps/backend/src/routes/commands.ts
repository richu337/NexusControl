import { Router } from "express";
import { z } from "zod";
import type { ControlCommand } from "@nexus/shared";
import { requireAuth, type AuthenticatedRequest } from "../middleware/auth.js";
import { param } from "../middleware/errorHandler.js";
import { commandLimiter } from "../middleware/rateLimit.js";
import { commandService } from "../services/commandService.js";

export const commandsRouter = Router();

const base = {
  deviceId: z.string().min(1),
};

const mouseSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("move"),
    x: z.number(),
    y: z.number(),
    screenWidth: z.number().optional(),
    screenHeight: z.number().optional(),
    sensitivity: z.number().min(0.1).max(3).optional(),
  }),
  z.object({
    type: z.literal("click"),
    button: z.enum(["left", "right", "middle"]),
    action: z.enum(["down", "up", "click", "double"]),
    x: z.number().optional(),
    y: z.number().optional(),
  }),
  z.object({
    type: z.literal("scroll"),
    dx: z.number(),
    dy: z.number(),
  }),
  z.object({
    type: z.literal("drag"),
    from: z.object({ x: z.number(), y: z.number() }),
    to: z.object({ x: z.number(), y: z.number() }),
  }),
]);

const keyboardSchema = z.object({
  type: z.enum(["text", "key", "shortcut"]),
  text: z.string().max(2048).optional(),
  key: z.string().max(64).optional(),
  modifiers: z.array(z.enum(["ctrl", "alt", "shift", "meta", "win"])).optional(),
  keyCode: z.number().optional(),
});

const commandSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("quick_action"), action: z.enum(["shutdown", "restart", "sleep", "hibernate", "lock", "logout"]) }),
  z.object({ kind: z.literal("mouse"), command: mouseSchema }),
  z.object({ kind: z.literal("keyboard"), command: keyboardSchema }),
  z.object({ kind: z.literal("media"), command: z.object({ action: z.enum(["playpause", "next", "previous", "volume_up", "volume_down", "mute"]), value: z.number().optional() }) }),
  z.object({ kind: z.literal("browser"), command: z.object({ action: z.enum(["open_url", "open_browser"]), url: z.string().max(2048).optional() }) }),
  z.object({ kind: z.literal("app"), command: z.object({ action: z.enum(["list", "launch", "close", "kill"]), pid: z.number().optional(), path: z.string().max(1024).optional() }) }),
  z.object({ kind: z.literal("screen"), command: z.object({ action: z.enum(["capture", "stream_start", "stream_stop", "stream_config"]), quality: z.number().min(1).max(100).optional(), fps: z.number().min(1).max(60).optional() }) }),
  z.object({ kind: z.literal("wake"), command: z.object({ macAddress: z.string() }) }),
  z.object({ kind: z.literal("clipboard_read") }),
  z.object({ kind: z.literal("clipboard_write"), text: z.string().max(65536) }),
]);

const dispatchSchema = z.object({ ...base, command: commandSchema });

const ACTIVITY_CATEGORY: Record<ControlCommand["kind"], "system" | "control" | "files" | "screen" | "clipboard"> = {
  quick_action: "system",
  mouse: "control",
  keyboard: "control",
  media: "control",
  browser: "control",
  app: "control",
  screen: "screen",
  wake: "system",
  clipboard_read: "clipboard",
  clipboard_write: "clipboard",
};

function describe(command: ControlCommand): string {
  switch (command.kind) {
    case "quick_action":
      return `Quick action: ${command.action}`;
    case "mouse":
      return `Mouse: ${command.command.type}`;
    case "keyboard":
      return command.command.type === "text"
        ? `Type: "${command.command.text?.slice(0, 40)}"`
        : `Keyboard: ${command.command.type}`;
    case "media":
      return `Media: ${command.command.action}`;
    case "browser":
      return `Browser: ${command.command.action}`;
    case "app":
      return `App: ${command.command.action}`;
    case "screen":
      return `Screen: ${command.command.action}`;
    case "wake":
      return "Wake-on-LAN";
    case "clipboard_read":
      return "Read clipboard";
    case "clipboard_write":
      return "Send clipboard text";
  }
}

commandsRouter.post("/dispatch", commandLimiter, requireAuth, async (req, res, next) => {
  try {
    const { uid } = (req as AuthenticatedRequest).user;
    const input = dispatchSchema.parse(req.body);
    const command: ControlCommand = input.command;
    const sent = await commandService.dispatch({
      ownerId: uid,
      deviceId: input.deviceId,
      command,
      description: describe(command),
      activityCategory: ACTIVITY_CATEGORY[command.kind],
      requireOnline: false,
    });
    res.json(sent);
  } catch (err) {
    next(err);
  }
});

commandsRouter.get("/:deviceId", requireAuth, async (req, res, next) => {
  try {
    const { uid } = (req as AuthenticatedRequest).user;
    const { db } = await import("../config/firebase.js");
    const { FIREBASE_COLLECTIONS } = await import("@nexus/shared");
    const snap = await db()
      .collection(FIREBASE_COLLECTIONS.COMMANDS)
      .where("ownerId", "==", uid)
      .where("deviceId", "==", param(req, "deviceId"))
      .orderBy("requestedAt", "desc")
      .limit(100)
      .get();
    res.json({ commands: snap.docs.map((d) => d.data()) });
  } catch (err) {
    next(err);
  }
});
