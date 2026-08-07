import admin from "firebase-admin";
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { env } from "./env.js";

let app: admin.app.App;

function resolveCredentials(): admin.ServiceAccount | string | undefined {
  // 1) Explicit JSON string (platform-friendly, no file needed on cloud hosts).
  if (env.firebase.serviceAccountJson) {
    return JSON.parse(env.firebase.serviceAccountJson) as admin.ServiceAccount;
  }
  // 2) Base64-encoded JSON string (single-line env var for hosts that dislike newlines).
  if (env.firebase.serviceAccountBase64) {
    const raw = Buffer.from(env.firebase.serviceAccountBase64, "base64").toString("utf-8");
    return JSON.parse(raw) as admin.ServiceAccount;
  }
  // 3) Path to a service account JSON file (local dev).
  if (env.firebase.serviceAccountPath && existsSync(resolve(env.firebase.serviceAccountPath))) {
    const raw = readFileSync(resolve(env.firebase.serviceAccountPath), "utf-8");
    return JSON.parse(raw) as admin.ServiceAccount;
  }
  // 4) Rely on GOOGLE_APPLICATION_CREDENTIALS / Application Default Credentials.
  if (env.firebase.projectId) {
    return undefined;
  }
  return undefined;
}

export function getFirebaseApp(): admin.app.App {
  if (app) return app;

  const credentials = resolveCredentials();
  if (!credentials && !env.firebase.projectId) {
    console.warn(
      "[firebase] No Firebase credentials configured. Auth/socket registration will be degraded. " +
        "Set FIREBASE_SERVICE_ACCOUNT_PATH, FIREBASE_SERVICE_ACCOUNT_JSON, " +
        "FIREBASE_SERVICE_ACCOUNT_B64 or FIREBASE_PROJECT_ID."
    );
  }

  app = admin.initializeApp({
    credential: credentials ? admin.credential.cert(credentials) : undefined,
    projectId: env.firebase.projectId ?? undefined,
  });
  return app;
}

export const db = (): FirebaseFirestore.Firestore => getFirebaseApp().firestore();
export const auth = (): admin.auth.Auth => getFirebaseApp().auth();
export const messaging = (): admin.messaging.Messaging => getFirebaseApp().messaging();
