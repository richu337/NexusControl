/* eslint-disable no-restricted-globals */
// Nexus Control Firebase Cloud Messaging service worker (compat SDK via CDN).
importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js");

const FIREBASE_CONFIG = {
  apiKey: self.__NEXUS_FIREBASE_CONFIG__?.apiKey,
  authDomain: self.__NEXUS_FIREBASE_CONFIG__?.authDomain,
  projectId: self.__NEXUS_FIREBASE_CONFIG__?.projectId,
  storageBucket: self.__NEXUS_FIREBASE_CONFIG__?.storageBucket,
  messagingSenderId: self.__NEXUS_FIREBASE_CONFIG__?.messagingSenderId,
  appId: self.__NEXUS_FIREBASE_CONFIG__?.appId,
};

if (self.__NEXUS_FIREBASE_CONFIG__?.apiKey && self.__NEXUS_FIREBASE_CONFIG__?.projectId) {
  const app = firebase.initializeApp(FIREBASE_CONFIG);
  const messaging = firebase.messaging(app);

  self.addEventListener("push", (event) => {
    const data = event.data?.json() ?? {};
    const title = data.notification?.title ?? "Nexus Control";
    const options = {
      body: data.notification?.body ?? "Something happened on your device.",
      icon: "/icon.svg",
      badge: "/icon.svg",
      data: { url: data.data?.url ?? "/" },
    };
    event.waitUntil(self.registration.showNotification(title, options));
  });

  self.addEventListener("notificationclick", (event) => {
    event.notification.close();
    const url = event.notification.data?.url ?? "/";
    event.waitUntil(self.clients.openWindow(url));
  });
}
