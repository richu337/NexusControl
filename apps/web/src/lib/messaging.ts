import { getToken } from "firebase/messaging";
import { getMessagingInstance } from "./firebase";
import { api } from "./api";
import { useAuthStore } from "../stores/authStore";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY as string,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID as string,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string,
  appId: import.meta.env.VITE_FIREBASE_APP_ID as string,
};

/**
 * Registers the device for Firebase Cloud Messaging and persists the token
 * with the backend so the server can push notifications.
 */
export async function initMessaging(): Promise<void> {
  if (!("serviceWorker" in navigator) || !("Notification" in window)) return;
  if (Notification.permission !== "granted") return;

  try {
    const messaging = await getMessagingInstance();
    if (!messaging) return;

    const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY;

    // Expose config to the compat service worker before registering it.
    (self as unknown as { __NEXUS_FIREBASE_CONFIG__?: typeof firebaseConfig }).__NEXUS_FIREBASE_CONFIG__ =
      firebaseConfig;

    const registration = await navigator.serviceWorker.register("/firebase-messaging-sw.js", {
      scope: "/firebase-messaging-sw",
    });

    const token = await getToken(messaging, { vapidKey, serviceWorkerRegistration: registration }).catch(
      () => null
    );

    if (token) {
      const user = useAuthStore.getState().user;
      if (user) {
        await api.post("/auth/fcm-token", { token }).catch(() => undefined);
      }
    }
  } catch {
    // Messaging setup is best-effort; never block the app on it.
  }
}
