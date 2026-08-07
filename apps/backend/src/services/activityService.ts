import { randomUUID } from "node:crypto";
import type {
  ActivityCategory,
  ActivityEntry,
  ActivityQuery,
  ActivitySeverity,
} from "@nexus/shared";
import { FIREBASE_COLLECTIONS } from "@nexus/shared";
import { db } from "../config/firebase.js";
import { logger } from "./logger.js";

function timestamp(): number {
  return Date.now();
}

export async function logActivity(input: {
  userId: string;
  deviceId?: string | null;
  deviceName?: string | null;
  category: ActivityCategory;
  action: string;
  description: string;
  severity?: ActivitySeverity;
  metadata?: Record<string, unknown> | null;
}): Promise<void> {
  const entry: ActivityEntry = {
    id: randomUUID(),
    userId: input.userId,
    deviceId: input.deviceId ?? null,
    deviceName: input.deviceName ?? null,
    category: input.category,
    action: input.action,
    description: input.description,
    severity: input.severity ?? "info",
    metadata: input.metadata ?? null,
    createdAt: timestamp(),
  };

  try {
    await db()
      .collection(FIREBASE_COLLECTIONS.ACTIVITY_LOGS)
      .doc(entry.id)
      .set(entry);
  } catch (err) {
    logger.error("Failed to write activity log", { error: (err as Error).message, userId: input.userId });
  }
}

export async function queryActivity(userId: string, query: ActivityQuery): Promise<{
  items: ActivityEntry[];
  nextCursor: string | null;
}> {
  const limit = Math.min(query.limit ?? 50, 100);
  let ref = db()
    .collection(FIREBASE_COLLECTIONS.ACTIVITY_LOGS)
    .where("userId", "==", userId)
    .orderBy("createdAt", "desc")
    .limit(limit);

  if (query.deviceId) {
    ref = ref.where("deviceId", "==", query.deviceId);
  }
  if (query.category) {
    ref = ref.where("category", "==", query.category);
  }
  if (query.from !== undefined) {
    ref = ref.where("createdAt", ">=", query.from);
  }
  if (query.to !== undefined) {
    ref = ref.where("createdAt", "<=", query.to);
  }

  const snap = await ref.get();
  const items = snap.docs.map((d) => d.data() as ActivityEntry);

  // Client-side search over returned page (Firestore lacks full-text).
  const filtered = query.search
    ? items.filter((item) =>
        [item.action, item.description, item.deviceName ?? ""]
          .join(" ")
          .toLowerCase()
          .includes(query.search!.toLowerCase())
      )
    : items;

  return { items: filtered, nextCursor: null };
}
