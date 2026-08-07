import { Capacitor } from "@capacitor/core";
import { Network } from "@capacitor/network";
import { reconnectSocket } from "./socket";
import { queryClient } from "./queryClient";

/**
 * Watches connectivity on the current platform (Capacitor Network plugin on
 * Android, browser online/offline events on web) and reconnects the Socket.IO
 * connection + refetches data when the network comes back.
 */
export function initNetworkAwareness(): void {
  const onOnline = () => {
    reconnectSocket();
    void queryClient.invalidateQueries();
  };

  if (Capacitor.isNativePlatform()) {
    void Network.addListener("networkStatusChange", (status) => {
      if (status.connected) onOnline();
    });
    void Network.getStatus().then((status) => {
      if (status.connected) reconnectSocket();
    });
  } else {
    window.addEventListener("online", onOnline);
  }
}
