import { initializeApp, type FirebaseApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, setPersistence, browserLocalPersistence, type Auth } from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";
import { getMessaging, isSupported as isMessagingSupported, type Messaging } from "firebase/messaging";
import { Capacitor } from "@capacitor/core";
import { capacitorPersistence } from "./capacitorAuthPersistence";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY as string,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID as string,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string,
  appId: import.meta.env.VITE_FIREBASE_APP_ID as string,
};

const hasConfig = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId
);

export const firebaseEnabled = hasConfig;

let app: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;
let messagingInstance: Messaging | null = null;

export function getApp(): FirebaseApp {
  if (!hasConfig) {
    throw new Error(
      "Firebase is not configured. Set VITE_FIREBASE_* environment variables."
    );
  }
  if (!app) app = initializeApp(firebaseConfig);
  return app;
}

export function getAuthInstance(): Auth {
  if (!authInstance) {
    authInstance = getAuth(getApp());
    const persistence = Capacitor.isNativePlatform()
      ? capacitorPersistence
      : browserLocalPersistence;
    void setPersistence(authInstance, persistence).catch((err) => {
      console.warn("[firebase] setPersistence failed", (err as Error).message);
    });
  }
  return authInstance;
}

export function getDbInstance(): Firestore {
  if (!dbInstance) dbInstance = getFirestore(getApp());
  return dbInstance;
}

export async function getMessagingInstance(): Promise<Messaging | null> {
  if (messagingInstance) return messagingInstance;
  if (!(await isMessagingSupported())) return null;
  messagingInstance = getMessaging(getApp());
  return messagingInstance;
}

export const googleProvider = new GoogleAuthProvider();

export { firebaseConfig };
