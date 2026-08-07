import { Router } from "express";
import { z } from "zod";
import { auth, db } from "../config/firebase.js";
import { FIREBASE_COLLECTIONS } from "@nexus/shared";
import { requireAuth, type AuthenticatedRequest } from "../middleware/auth.js";
import { authLimiter, strictLimiter } from "../middleware/rateLimit.js";
import { logActivity } from "../services/activityService.js";

export const authRouter = Router();

const registerSchema = z.object({
  displayName: z.string().min(1).max(64).optional(),
});

// The client already created the Firebase Auth user (createUserWithEmailAndPassword),
// so this only persists the profile into Firestore for that authenticated user.
authRouter.post("/register", authLimiter, requireAuth, async (req, res, next) => {
  try {
    const { uid, email, name } = (req as AuthenticatedRequest).user;
    const input = registerSchema.parse(req.body);
    const user = await auth().getUser(uid);
    const displayName = input.displayName ?? name ?? user.displayName ?? email?.split("@")[0] ?? "User";
    await db()
      .collection(FIREBASE_COLLECTIONS.USERS)
      .doc(uid)
      .set({
        profile: {
          uid,
          email: user.email ?? email,
          displayName,
          photoURL: user.photoURL ?? null,
          createdAt: Date.now(),
        },
        settings: {
          theme: "dark",
          notifications: true,
          autoConnect: false,
          language: "en",
          sessionTimeoutMinutes: 30,
        },
        fcmTokens: [],
      });
    await logActivity({
      userId: uid,
      category: "auth",
      action: "register",
      description: "Account created",
      severity: "success",
    });
    res.status(201).json({ uid });
  } catch (err) {
    next(err);
  }
});

// Returns the signed-in user's full profile + settings, creating a default
// profile on first visit (covers Google sign-in and legacy users).
authRouter.get("/me", requireAuth, async (req, res, next) => {
  try {
    const { uid, email, name } = (req as AuthenticatedRequest).user;
    const ref = db().collection(FIREBASE_COLLECTIONS.USERS).doc(uid);
    const doc = await ref.get();
    if (!doc.exists) {
      const profile = {
        uid,
        email,
        displayName: name ?? email?.split("@")[0] ?? "User",
        photoURL: null,
        createdAt: Date.now(),
      };
      const settings = {
        theme: "dark",
        notifications: true,
        autoConnect: false,
        language: "en",
        sessionTimeoutMinutes: 30,
      };
      await ref.set({ profile, settings, fcmTokens: [] });
      res.json({ profile, settings, fcmTokens: [] });
      return;
    }
    res.json(doc.data());
  } catch (err) {
    next(err);
  }
});

const settingsSchema = z.object({
  theme: z.enum(["dark", "light"]).optional(),
  notifications: z.boolean().optional(),
  autoConnect: z.boolean().optional(),
  startupWithWindows: z.boolean().optional(),
  language: z.string().min(2).max(8).optional(),
  sessionTimeoutMinutes: z.number().int().min(1).max(1440).optional(),
  security: z.record(z.unknown()).optional(),
});

authRouter.patch("/settings", requireAuth, async (req, res, next) => {
  try {
    const { uid } = (req as AuthenticatedRequest).user;
    const input = settingsSchema.parse(req.body);
    const ref = db().collection(FIREBASE_COLLECTIONS.USERS).doc(uid);
    const doc = await ref.get();
    if (!doc.exists) {
      res.status(404).json({ error: "Profile not found" });
      return;
    }
    const current = doc.data()!.settings ?? {};
    await ref.update({ settings: { ...current, ...input } });
    await logActivity({
      userId: uid,
      category: "settings",
      action: "update_settings",
      description: "Settings updated",
      metadata: { keys: Object.keys(input) },
    });
    res.json({ settings: { ...current, ...input } });
  } catch (err) {
    next(err);
  }
});

// Registers an FCM device token for push notifications.
authRouter.post("/fcm-token", strictLimiter, requireAuth, async (req, res, next) => {
  try {
    const { uid } = (req as AuthenticatedRequest).user;
    const input = z.object({ token: z.string().min(10) }).parse(req.body);
    const ref = db().collection(FIREBASE_COLLECTIONS.USERS).doc(uid);
    const doc = await ref.get();
    const tokens: string[] = doc.data()?.fcmTokens ?? [];
    if (!tokens.includes(input.token)) {
      await ref.update({ fcmTokens: [...tokens, input.token] });
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
