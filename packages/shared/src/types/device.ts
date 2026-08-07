export type DeviceType = "laptop" | "desktop" | "tablet" | "phone" | "unknown";
export type DevicePlatform = "windows" | "macos" | "linux" | "android" | "ios" | "unknown";
export type OnlineStatus = "online" | "offline" | "unknown";

export interface DeviceStats {
  cpu: number | null;
  cpuModel: string | null;
  ramUsed: number | null;
  ramTotal: number | null;
  diskUsed: number | null;
  diskTotal: number | null;
  battery: number | null;
  batteryCharging: boolean | null;
  network: string | null;
  networkType: string | null;
  uptime: number | null;
  lastUpdated: number | null;
}

export interface DeviceInfo {
  id: string;
  name: string;
  type: DeviceType;
  os: DevicePlatform;
  osVersion: string | null;
  version: string;
  ipAddress: string | null;
  macAddress: string | null;
  hostname: string | null;
  pairedAt: number;
  lastSeen: number | null;
  online: boolean;
  favorite: boolean;
  group: string | null;
  nickname: string | null;
  remoteControlEnabled: boolean;
  stats: DeviceStats;
}

export type DeviceSummary = Pick<
  DeviceInfo,
  | "id"
  | "name"
  | "type"
  | "os"
  | "version"
  | "ipAddress"
  | "lastSeen"
  | "online"
  | "favorite"
  | "group"
  | "nickname"
> & { stats: Partial<DeviceStats> };

export interface DeviceUpdate {
  name?: string;
  nickname?: string;
  group?: string;
  favorite?: boolean;
  remoteControlEnabled?: boolean;
}

export type { CommandResult } from "./commands.js";
