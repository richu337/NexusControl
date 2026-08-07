import si from "systeminformation";
import { AGENT_VERSION, type SystemStats } from "@nexus/shared";

export interface CollectedStats extends SystemStats {
  ipAddress: string | null;
  macAddress: string | null;
  hostname: string | null;
  osVersion: string | null;
  version: string;
}

let cachedBattery: { percent: number; charging: boolean } | null = null;
let batteryCacheAt = 0;

/**
 * Collects CPU, RAM, disk, battery and network stats.
 * Battery data is cached for 30s because some Windows builds report it slowly.
 */
export async function collectStats(): Promise<CollectedStats> {
  const [cpuLoad, cpuInfo, mem, disk, os, network] = await Promise.all([
    si.currentLoad(),
    si.cpu(),
    si.mem(),
    si.fsSize(),
    si.osInfo(),
    si.networkInterfaces(),
  ]);

  const root = disk.find((d) => d.mount === "C:" && d.fs.includes("NTFS")) ?? disk[0];

  if (Date.now() - batteryCacheAt > 30_000) {
    try {
      const bat = await si.battery();
      cachedBattery =
        bat.hasBattery
          ? { percent: Math.round(bat.percent), charging: bat.isCharging }
          : null;
      batteryCacheAt = Date.now();
    } catch {
      cachedBattery = null;
    }
  }

  const iface = network
    .filter((i) => !i.internal && i.operstate === "up" && i.ip4)
    .sort((a, b) => (a.type === "wired" ? -1 : 1))[0];

  const uptime = await si.time();

  return {
    cpu: Math.round(cpuLoad.currentLoad * 10) / 10,
    cpuModel: cpuInfo.model ?? null,
    ramUsed: Math.round(mem.used / 1024 / 1024),
    ramTotal: Math.round(mem.total / 1024 / 1024),
    diskUsed: root ? Math.round(root.used / 1024 / 1024 / 1024) : 0,
    diskTotal: root ? Math.round(root.size / 1024 / 1024 / 1024) : 0,
    battery: cachedBattery?.percent ?? null,
    batteryCharging: cachedBattery?.charging ?? null,
    network: iface?.ip4 ?? null,
    networkType: iface?.type ?? null,
    uptime: Math.floor(uptime.uptime),
    ipAddress: iface?.ip4 ?? null,
    macAddress: iface?.mac ?? null,
    hostname: os.hostname ?? null,
    osVersion: `${os.distro} ${os.release} ${os.arch}`.trim(),
    version: AGENT_VERSION,
  };
}

export async function screenSize(): Promise<{ width: number; height: number }> {
  const { runPowerShellJson } = await import("./powershell.js");
  const result = await runPowerShellJson<{ width: number; height: number }>(
    `Add-Type -AssemblyName System.Windows.Forms
     $bounds = [System.Windows.Forms.SystemInformation]::VirtualScreen
     [pscustomobject]@{ width = $bounds.Width; height = $bounds.Height }`
  );
  if (result.ok && result.data) return result.data;
  return { width: 1920, height: 1080 };
}
