import { create } from "zustand";
import type { DeviceSummary } from "@nexus/shared";
import { onSocketEvent } from "../lib/socket";

interface DeviceStatusPayload {
  deviceId: string;
  stats?: {
    cpu?: number | null;
    ramUsed?: number | null;
    ramTotal?: number | null;
    diskUsed?: number | null;
    diskTotal?: number | null;
    battery?: number | null;
    batteryCharging?: boolean | null;
    network?: string | null;
    uptime?: number | null;
    lastUpdated?: number | null;
  };
  online?: boolean;
  lastSeen?: number;
}

interface DeviceStore {
  devices: DeviceSummary[];
  selectedDeviceId: string | null;
  setSelectedDevice: (deviceId: string) => void;
  setDevices: (devices: DeviceSummary[]) => void;
  upsertDevice: (device: DeviceSummary) => void;
  removeDevice: (deviceId: string) => void;
  applyStatus: (payload: DeviceStatusPayload) => void;
  onlineCount: () => number;
}

export const useDeviceStore = create<DeviceStore>((set, get) => ({
  devices: [],
  selectedDeviceId: null,

  setSelectedDevice: (deviceId) => set({ selectedDeviceId: deviceId }),

  setDevices: (devices) => set({ devices }),

  upsertDevice: (device) => {
    const exists = get().devices.some((d) => d.id === device.id);
    if (exists) {
      set({
        devices: get().devices.map((d) => (d.id === device.id ? { ...d, ...device } : d)),
      });
    } else {
      set({ devices: [device, ...get().devices] });
    }
  },

  removeDevice: (deviceId) =>
    set({ devices: get().devices.filter((d) => d.id !== deviceId) }),

  applyStatus: (payload) => {
    set({
      devices: get().devices.map((d) =>
        d.id === payload.deviceId
          ? {
              ...d,
              online: payload.online ?? d.online,
              lastSeen: payload.lastSeen ?? d.lastSeen,
              stats: {
                ...d.stats,
                ...payload.stats,
                lastUpdated: payload.stats?.lastUpdated ?? payload.lastSeen ?? Date.now(),
              },
            }
          : d
      ),
    });
  },

  onlineCount: () => get().devices.filter((d) => d.online).length,
}));

// Wire live status updates into the store once loaded.
export function attachLiveDeviceUpdates(): () => void {
  const off = onSocketEvent("client:device_status", (raw) => {
    useDeviceStore.getState().applyStatus(raw as DeviceStatusPayload);
  });
  return off;
}
