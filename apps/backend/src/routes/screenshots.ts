import { Router } from "express";
import { FIREBASE_COLLECTIONS } from "@nexus/shared";
import { db } from "../config/firebase.js";
import { requireAuth, type AuthenticatedRequest } from "../middleware/auth.js";
import { param } from "../middleware/errorHandler.js";
import { strictLimiter } from "../middleware/rateLimit.js";
import {
  saveScreenshot,
  readScreenshotBase64,
  deleteScreenshot,
} from "../services/screenshotStore.js";

export const screenshotsRouter = Router();

screenshotsRouter.get("/", requireAuth, async (req, res, next) => {
  try {
    const { uid } = (req as AuthenticatedRequest).user;
    const deviceId = req.query.deviceId as string | undefined;
    let ref = db()
      .collection(FIREBASE_COLLECTIONS.SCREENSHOTS)
      .where("ownerId", "==", uid)
      .orderBy("createdAt", "desc")
      .limit(50);
    if (deviceId) {
      ref = db()
        .collection(FIREBASE_COLLECTIONS.SCREENSHOTS)
        .where("ownerId", "==", uid)
        .where("deviceId", "==", deviceId)
        .orderBy("createdAt", "desc")
        .limit(50);
    }
    const snap = await ref.get();
    res.json({ screenshots: snap.docs.map((d) => d.data()) });
  } catch (err) {
    next(err);
  }
});

screenshotsRouter.post("/register", strictLimiter, requireAuth, async (req, res, next) => {
  try {
    const { uid } = (req as AuthenticatedRequest).user;
    const { fileId, deviceId, deviceName, base64 } = req.body as {
      fileId: string;
      deviceId: string;
      deviceName: string;
      base64: string;
    };
    if (!fileId || !deviceId || !base64) {
      res.status(400).json({ error: "fileId, deviceId and base64 are required" });
      return;
    }
    saveScreenshot(fileId, base64);
    await db().collection(FIREBASE_COLLECTIONS.SCREENSHOTS).doc(fileId).set({
      id: fileId,
      ownerId: uid,
      deviceId,
      deviceName,
      createdAt: Date.now(),
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// Returns the screenshot image as base64 (backend disk, no cloud storage).
screenshotsRouter.get("/:fileId/image", requireAuth, async (req, res, next) => {
  try {
    const { uid } = (req as AuthenticatedRequest).user;
    const fileId = param(req, "fileId");
    const ref = db().collection(FIREBASE_COLLECTIONS.SCREENSHOTS).doc(fileId);
    const doc = await ref.get();
    if (!doc.exists || doc.data()?.ownerId !== uid) {
      res.status(404).json({ error: "Screenshot not found" });
      return;
    }
    const base64 = readScreenshotBase64(fileId);
    res.json({ base64 });
  } catch (err) {
    next(err);
  }
});

screenshotsRouter.delete("/:fileId", requireAuth, async (req, res, next) => {
  try {
    const { uid } = (req as AuthenticatedRequest).user;
    const ref = db().collection(FIREBASE_COLLECTIONS.SCREENSHOTS).doc(param(req, "fileId"));
    const doc = await ref.get();
    if (!doc.exists || doc.data()?.ownerId !== uid) {
      res.status(404).json({ error: "Screenshot not found" });
      return;
    }
    await ref.delete();
    deleteScreenshot(param(req, "fileId"));
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
