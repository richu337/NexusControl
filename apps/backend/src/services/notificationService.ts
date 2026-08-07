import { randomUUID } from "node:crypto";
import type { Message } from "firebase-admin/messaging";
import { FIREBASE_COLLECTIONS } from "@nexus/shared";
import { db, messaging } from "../config/firebase.js";
import { logger } from "./logger.js";

export interface PushPayload {
  title: string;
  body: string;
  type:
    | "device_online"
    | "device_offline"
    | "pairing"
    | "file_transfer"
    | "command_completed"
    | "screenshot"
    | "info";
  deviceId?: string | null;
  data?: Record<string, string>;
}

/**
 * Persists a notification to Firestore and attempts to deliver an FCM push
 * to the user's registered device tokens.
 */
export async function notifyUser(
  userId: string,
  payload: PushPayload
): Promise<void> {
  const notification = {
    id: randomUUID(),
    userId,
    title: payload.title,
    body: payload.body,
    type: payload.type,
    deviceId: payload.deviceId ?? null,
    data: payload.data ?? null,
    read: false,
    createdAt: Date.now(),
  };

  try {
    await db().collection(FIREBASE_COLLECTIONS.NOTIFICATIONS).doc(notification.id).set(notification);
  } catch (err) {
    logger.warn("Failed to persist notification", { error: (err as Error).message });
  }

  try {
    const userSnap = await db().collection(FIREBASE_COLLECTIONS.USERS).doc(userId).get();
    const tokens = (userSnap.data()?.fcmTokens as string[] | undefined) ?? [];

    if (tokens.length === 0) return;

    const messages: Message[] = tokens.map((token) => ({
      token,
      notification: { title: payload.title, body: payload.body },
      data: {
        type: payload.type,
        ...(payload.deviceId ? { deviceId: payload.deviceId } : {}),
        ...payload.data,
      },
      android: { priority: "high" },
    }));

    const results = await Promise.allSettled(messages.map((m) => messaging().send(m)));
    const failedTokens = tokens.filter((_, i) => results[i]?.status === "rejected");
    if (failedTokens.length > 0) {
      await db()
        .collection(FIREBASE_COLLECTIONS.USERS)
        .doc(userId)
        .update({
          fcmTokens: tokens.filter((t) => !failedTokens.includes(t)),
        });
    }
  } catch (err) {
    logger.warn("FCM delivery failed", { error: (err as Error).message });
  }
}
