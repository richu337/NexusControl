import { Router } from "express";
import { z } from "zod";
import { FIREBASE_COLLECTIONS, PAIRING_CODE_TTL_MS } from "@nexus/shared";
import { db } from "../config/firebase.js";
import { requireAuth, type AuthenticatedRequest } from "../middleware/auth.js";
import { strictLimiter } from "../middleware/rateLimit.js";
import { deviceManager } from "../services/deviceManager.js";
import { logActivity } from "../services/activityService.js";
import { notifyUser } from "../services/notificationService.js";

export const pairRouter = Router();

/**
 * Approves a pairing for an announced agent.
 * Body: { code, deviceId?, secret?, name? }
 * The QR/6-digit code must match a pending agent announcement.
 */
const approveSchema = z.object({
  code: z.string().regex(/^\d{6}$/),
});

pairRouter.post("/approve", strictLimiter, requireAuth, async (req, res, next) => {
  try {
    const { uid } = (req as AuthenticatedRequest).user;
    const { code } = approveSchema.parse(req.body);

    const pending = deviceManager.getPendingPair(code);
    if (!pending || Date.now() - pending.announcedAt > PAIRING_CODE_TTL_MS) {
      res.status(400).json({ error: "Invalid or expired pairing code" });
      return;
    }

    const device = await deviceManager.approvePairing(code, uid);
    if (!device) {
      res.status(400).json({ error: "Pairing no longer available" });
      return;
    }

    await logActivity({
      userId: uid,
      deviceId: device.id,
      deviceName: device.name,
      category: "pairing",
      action: "pair_device",
      description: `Paired device "${device.name}"`,
      severity: "success",
      metadata: { method: "code" },
    });

    await notifyUser(uid, {
      title: "Device paired",
      body: `${device.name} is now connected to your account.`,
      type: "pairing",
      deviceId: device.id,
    });

    res.json({ device });
  } catch (err) {
    next(err);
  }
});

// Validates a QR payload scanned by the dashboard and returns pairing context.
pairRouter.post("/qr-validate", strictLimiter, requireAuth, async (req, res, next) => {
  try {
    const { uid } = (req as AuthenticatedRequest).user;
    const input = z
      .object({
        payload: z.string().max(4096),
      })
      .parse(req.body);

    let parsed: { app?: string; v?: number; deviceId?: string; secret?: string; code?: string };
    try {
      parsed = JSON.parse(input.payload);
    } catch {
      res.status(400).json({ error: "Invalid QR payload" });
      return;
    }

    if (parsed.app !== "nexus-control" || !parsed.code || !parsed.deviceId || !parsed.secret) {
      res.status(400).json({ error: "Unrecognized pairing payload" });
      return;
    }

    const pending = deviceManager.getPendingPair(parsed.code);
    if (!pending || pending.deviceId !== parsed.deviceId) {
      res.status(400).json({ error: "Device is not currently announcing a pairing. Restart the agent and try again." });
      return;
    }

    const device = await deviceManager.approvePairing(parsed.code, uid);
    if (!device) {
      res.status(400).json({ error: "Pairing failed" });
      return;
    }

    await logActivity({
      userId: uid,
      deviceId: device.id,
      deviceName: device.name,
      category: "pairing",
      action: "pair_device",
      description: `Paired device "${device.name}" via QR`,
      severity: "success",
      metadata: { method: "qr" },
    });

    res.json({ device });
  } catch (err) {
    next(err);
  }
});

// Lists any pending pair requests for the signed-in user (multi-device pairing from dashboard).
pairRouter.get("/pending", requireAuth, async (_req, res) => {
  res.json({ pending: 0, message: "Pairing uses a live 6-digit code shown by the agent." });
});
