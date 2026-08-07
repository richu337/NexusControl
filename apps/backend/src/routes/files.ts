import { Router } from "express";
import { z } from "zod";
import { FIREBASE_COLLECTIONS } from "@nexus/shared";
import { db } from "../config/firebase.js";
import { requireAuth, type AuthenticatedRequest } from "../middleware/auth.js";
import { fileLimiter } from "../middleware/rateLimit.js";
import { deviceManager } from "../services/deviceManager.js";
import { commandService } from "../services/commandService.js";
import { logActivity } from "../services/activityService.js";

export const filesRouter = Router();

// List drives / folders on the remote device.
filesRouter.post("/list", fileLimiter, requireAuth, async (req, res, next) => {
  try {
    const { uid } = (req as AuthenticatedRequest).user;
    const input = z
      .object({ deviceId: z.string(), path: z.string().max(4096).nullable().optional() })
      .parse(req.body);
    const delivered = deviceManager.sendToDevice(input.deviceId, "server:file_list", {
      path: input.path ?? null,
      requestId: `list-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    });
    if (!delivered) {
      res.status(409).json({ error: "Device is offline" });
      return;
    }
    await logActivity({
      userId: uid,
      deviceId: input.deviceId,
      category: "files",
      action: "browse",
      description: `Browsed ${input.path ?? "drives"}`,
      metadata: { path: input.path ?? null },
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// File operations: rename / delete / mkdir / copy / move
filesRouter.post("/operate", fileLimiter, requireAuth, async (req, res, next) => {
  try {
    const { uid } = (req as AuthenticatedRequest).user;
    const input = z
      .object({
        deviceId: z.string(),
        operation: z.enum(["rename", "delete", "mkdir", "copy", "move", "search"]),
        path: z.string().max(4096),
        target: z.string().max(4096).optional(),
        query: z.string().max(256).optional(),
      })
      .parse(req.body);

    const delivered = deviceManager.sendToDevice(input.deviceId, "server:file_operate", input);
    if (!delivered) {
      res.status(409).json({ error: "Device is offline" });
      return;
    }
    await logActivity({
      userId: uid,
      deviceId: input.deviceId,
      category: "files",
      action: input.operation,
      description: `${input.operation} ${input.path}`,
      severity: input.operation === "delete" ? "warning" : "info",
      metadata: { path: input.path, target: input.target ?? null },
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// Initiate a download of a remote file (agent streams it back over socket).
filesRouter.post("/download", fileLimiter, requireAuth, async (req, res, next) => {
  try {
    const { uid } = (req as AuthenticatedRequest).user;
    const input = z
      .object({ deviceId: z.string(), path: z.string().max(4096), requestId: z.string() })
      .parse(req.body);
    const delivered = deviceManager.sendToDevice(input.deviceId, "server:file_download", {
      path: input.path,
      requestId: input.requestId,
    });
    if (!delivered) {
      res.status(409).json({ error: "Device is offline" });
      return;
    }
    await logActivity({
      userId: uid,
      deviceId: input.deviceId,
      category: "files",
      action: "download",
      description: `Downloading ${input.path}`,
      metadata: { path: input.path },
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// Upload a file: the client sends base64 to the backend, which relays it to the agent over socket.
filesRouter.post("/upload/start", fileLimiter, requireAuth, async (req, res, next) => {
  try {
    const { uid } = (req as AuthenticatedRequest).user;
    const input = z
      .object({ deviceId: z.string(), name: z.string().min(1).max(256), sizeBytes: z.number().int().min(0) })
      .parse(req.body);

    const ref = await db().collection(FIREBASE_COLLECTIONS.FILE_TRANSFERS).add({
      deviceId: input.deviceId,
      ownerId: uid,
      direction: "upload",
      name: input.name,
      sizeBytes: input.sizeBytes,
      transferredBytes: 0,
      status: "queued",
      error: null,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });

    await logActivity({
      userId: uid,
      deviceId: input.deviceId,
      category: "files",
      action: "upload",
      description: `Uploading ${input.name}`,
      metadata: { name: input.name, size: input.sizeBytes },
    });

    res.json({ uploadId: ref.id });
  } catch (err) {
    next(err);
  }
});

// Relays the file bytes (base64) to the agent so it can write them to disk.
filesRouter.post("/upload/data", fileLimiter, requireAuth, async (req, res, next) => {
  try {
    const { uid } = (req as AuthenticatedRequest).user;
    const input = z
      .object({
        deviceId: z.string(),
        uploadId: z.string(),
        base64: z.string().min(1),
        destDir: z.string().max(4096).optional(),
      })
      .parse(req.body);

    const uploadRef = db().collection(FIREBASE_COLLECTIONS.FILE_TRANSFERS).doc(input.uploadId);
    const uploadDoc = await uploadRef.get();
    if (!uploadDoc.exists || uploadDoc.data()?.ownerId !== uid) {
      res.status(404).json({ error: "Upload not found" });
      return;
    }

    const delivered = deviceManager.sendToDevice(input.deviceId, "server:file_upload", {
      fileName: uploadDoc.data()?.name ?? "file",
      uploadId: input.uploadId,
      destDir: input.destDir ?? "C:\\Users\\Public\\Downloads",
      base64: input.base64,
    });
    if (!delivered) {
      res.status(409).json({ error: "Device is offline" });
      return;
    }
    await uploadRef.update({
      status: "transferring",
      transferredBytes: Math.floor(input.base64.length * 0.75),
      updatedAt: Date.now(),
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
