import { Router } from "express";
import { FIREBASE_COLLECTIONS } from "@nexus/shared";
import { db } from "../config/firebase.js";
import { requireAuth, type AuthenticatedRequest } from "../middleware/auth.js";
import { param } from "../middleware/errorHandler.js";

export const notificationsRouter = Router();

notificationsRouter.get("/", requireAuth, async (req, res, next) => {
  try {
    const { uid } = (req as AuthenticatedRequest).user;
    const snap = await db()
      .collection(FIREBASE_COLLECTIONS.NOTIFICATIONS)
      .where("userId", "==", uid)
      .orderBy("createdAt", "desc")
      .limit(50)
      .get();
    res.json({ notifications: snap.docs.map((d) => d.data()) });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.post("/:id/read", requireAuth, async (req, res, next) => {
  try {
    const { uid } = (req as AuthenticatedRequest).user;
    const ref = db().collection(FIREBASE_COLLECTIONS.NOTIFICATIONS).doc(param(req, "id"));
    const doc = await ref.get();
    if (!doc.exists || doc.data()?.userId !== uid) {
      res.status(404).json({ error: "Notification not found" });
      return;
    }
    await ref.update({ read: true });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.post("/read-all", requireAuth, async (req, res, next) => {
  try {
    const { uid } = (req as AuthenticatedRequest).user;
    const snap = await db()
      .collection(FIREBASE_COLLECTIONS.NOTIFICATIONS)
      .where("userId", "==", uid)
      .where("read", "==", false)
      .get();
    await Promise.all(snap.docs.map((d) => d.ref.update({ read: true })));
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
