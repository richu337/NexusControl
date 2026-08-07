export interface SystemStats {
  cpu: number;
  cpuModel: string | null;
  ramUsed: number;
  ramTotal: number;
  diskUsed: number;
  diskTotal: number;
  battery: number | null;
  batteryCharging: boolean | null;
  network: string | null;
  networkType: string | null;
  uptime: number;
}

export interface ScreenInfo {
  width: number;
  height: number;
  scale: number;
}

export interface DesktopSession {
  sessionId: string;
  socketId: string;
  deviceId: string;
  startedAt: number;
}
