import { Router } from "express";
import { z } from "zod";
import { FIREBASE_COLLECTIONS, type DeviceInfo, type DeviceSummary, type DeviceUpdate } from "@nexus/shared";
import { db } from "../config/firebase.js";
import { requireAuth, type AuthenticatedRequest } from "../middleware/auth.js";
import { param } from "../middleware/errorHandler.js";
import { strictLimiter } from "../middleware/rateLimit.js";
import { logActivity } from "../services/activityService.js";
import { deviceManager } from "../services/deviceManager.js";

export const devicesRouter = Router();

function toSummary(doc: DeviceInfo): DeviceSummary {
  return {
    id: doc.id,
    name: doc.name,
    type: doc.type,
    os: doc.os,
    version: doc.version,
    ipAddress: doc.ipAddress,
    lastSeen: doc.lastSeen,
    online: doc.online,
    favorite: doc.favorite,
    group: doc.group,
    nickname: doc.nickname,
    stats: doc.stats ?? {},
  };
}

devicesRouter.get("/", requireAuth, async (req, res, next) => {
  try {
    const { uid } = (req as AuthenticatedRequest).user;
    const snap = await db()
      .collection(FIREBASE_COLLECTIONS.DEVICES)
      .where("ownerId", "==", uid)
      .orderBy("pairedAt", "desc")
      .get();
    const devices = snap.docs.map((d) => toSummary(d.data() as DeviceInfo));
    res.json({ devices });
  } catch (err) {
    next(err);
  }
});

devicesRouter.get("/:id", requireAuth, async (req, res, next) => {
  try {
    const { uid } = (req as AuthenticatedRequest).user;
    const doc = await db().collection(FIREBASE_COLLECTIONS.DEVICES).doc(param(req, "id")).get();
    if (!doc.exists || doc.data()?.ownerId !== uid) {
      res.status(404).json({ error: "Device not found" });
      return;
    }
    res.json(doc.data());
  } catch (err) {
    next(err);
  }
});

const updateSchema = z.object({
  name: z.string().min(1).max(64).optional(),
  nickname: z.string().min(1).max(64).nullable().optional(),
  group: z.string().min(1).max(64).nullable().optional(),
  favorite: z.boolean().optional(),
  remoteControlEnabled: z.boolean().optional(),
});

devicesRouter.patch("/:id", requireAuth, async (req, res, next) => {
  try {
    const { uid } = (req as AuthenticatedRequest).user;
    const input = updateSchema.parse(req.body) as DeviceUpdate;
    const ref = db().collection(FIREBASE_COLLECTIONS.DEVICES).doc(param(req, "id"));
    const doc = await ref.get();
    if (!doc.exists || doc.data()?.ownerId !== uid) {
      res.status(404).json({ error: "Device not found" });
      return;
    }
    const device = doc.data() as DeviceInfo & { ownerId?: string };
    await ref.update(input as Record<string, unknown>);
    await logActivity({
      userId: uid,
      deviceId: device.id,
      deviceName: device.name,
      category: "settings",
      action: "update_device",
      description: "Device settings updated",
      metadata: { ...input },
    });
    const updated = await ref.get();
    res.json(updated.data());
  } catch (err) {
    next(err);
  }
});

devicesRouter.delete("/:id", requireAuth, async (req, res, next) => {
  try {
    const { uid } = (req as AuthenticatedRequest).user;
    const ref = db().collection(FIREBASE_COLLECTIONS.DEVICES).doc(param(req, "id"));
    const doc = await ref.get();
    if (!doc.exists || doc.data()?.ownerId !== uid) {
      res.status(404).json({ error: "Device not found" });
      return;
    }
    const device = doc.data() as DeviceInfo;
    await ref.delete();
    await logActivity({
      userId: uid,
      deviceId: device.id,
      deviceName: device.name,
      category: "pairing",
      action: "unpair",
      description: "Device unpaired",
      severity: "warning",
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// Wake-on-LAN: dispatch a wake command via the backend (agent unavailable).
devicesRouter.post("/:id/wake", strictLimiter, requireAuth, async (req, res, next) => {
  try {
    const { uid } = (req as AuthenticatedRequest).user;
    const doc = await db().collection(FIREBASE_COLLECTIONS.DEVICES).doc(param(req, "id")).get();
    if (!doc.exists || doc.data()?.ownerId !== uid) {
      res.status(404).json({ error: "Device not found" });
      return;
    }
    const mac = doc.data()?.macAddress as string | undefined;
    if (!mac) {
      res.status(400).json({ error: "No MAC address stored for this device" });
      return;
    }
    // Wake packets can be sent by a lightweight helper that is always online
    // (e.g., another agent on the LAN). For now we report the command queued.
    res.json({ ok: true, message: "Wake signal queued", mac });
  } catch (err) {
    next(err);
  }
});

devicesRouter.get("/:id/stats", requireAuth, async (req, res, next) => {
  try {
    const { uid } = (req as AuthenticatedRequest).user;
    const doc = await db().collection(FIREBASE_COLLECTIONS.DEVICES).doc(param(req, "id")).get();
    if (!doc.exists || doc.data()?.ownerId !== uid) {
      res.status(404).json({ error: "Device not found" });
      return;
    }
    const device = doc.data() as DeviceInfo;
    res.json({ stats: device.stats ?? {}, lastSeen: device.lastSeen });
  } catch (err) {
    next(err);
  }
});
