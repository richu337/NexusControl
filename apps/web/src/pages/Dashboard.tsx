import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  MonitorSmartphone,
  Plus,
  Power,
  RotateCcw,
  Moon,
  Snowflake,
  Lock,
  LogOut,
  Cpu,
  MemoryStick,
  HardDrive,
  Battery,
  Wifi,
  ChevronRight,
} from "lucide-react";
import { useDevicesQuery, useDevice } from "../hooks/useDevices";
import { useQuickActions } from "../hooks/useCommands";
import { useDeviceStore } from "../stores/deviceStore";
import { useAuthStore } from "../stores/authStore";
import { useToast } from "../hooks/useToast";
import { Card } from "../components/ui/Card";
import { Badge } from "../components/ui/Badge";
import { ProgressRing } from "../components/ui/Progress";
import { DeviceCardSkeleton } from "../components/ui/Skeleton";
import { EmptyState } from "../components/ui/EmptyState";
import { formatTime, formatUptime, percent, cn } from "../lib/utils";
import { QUICK_ACTIONS, type DeviceSummary } from "@nexus/shared";

const quickIcons = {
  shutdown: Power,
  restart: RotateCcw,
  sleep: Moon,
  hibernate: Snowflake,
  lock: Lock,
  logout: LogOut,
} as const;

function StatTile({
  icon: Icon,
  label,
  value,
  sub,
}: {
  icon: typeof Cpu;
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <div className="glass rounded-xl px-3 py-2.5">
      <div className="flex items-center gap-2 text-zinc-400">
        <Icon size={13} />
        <span className="text-[10px] font-semibold uppercase tracking-wider">{label}</span>
      </div>
      <div className="mt-1 font-display text-base font-semibold text-white">{value}</div>
      {sub && <div className="text-[10px] text-zinc-500">{sub}</div>}
    </div>
  );
}

function DeviceCard({ device, index }: { device: DeviceSummary; index: number }) {
  const navigate = useNavigate();
  const setSelectedDevice = useDeviceStore((s) => s.setSelectedDevice);
  const { run } = useQuickActions(device.id);
  const toast = useToast();

  const cpu = percent(device.stats.cpu as number, 100);
  const ram = percent(device.stats.ramUsed, device.stats.ramTotal);
  const disk = percent(device.stats.diskUsed, device.stats.diskTotal);

  const handleAction = async (action: (typeof QUICK_ACTIONS)[number]) => {
    if (action.danger) {
      const confirmed = window.confirm(
        `${action.label} ${device.name}? This cannot be undone.`
      );
      if (!confirmed) return;
    }
    try {
      await run(action.command);
      toast.info(`${action.label} command sent to ${device.name}`);
    } catch (err) {
      toast.error("Command failed", (err as Error).message);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.08 }}
    >
      <Card hover className="overflow-hidden p-5">
        <div className="flex items-start justify-between gap-3">
          <button
            onClick={() => {
              setSelectedDevice(device.id);
              navigate("/remote");
            }}
            className="flex flex-1 items-center gap-4 text-left"
          >
            <div
              className={cn(
                "flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl",
                device.online
                  ? "bg-primary/15 text-primary shadow-glow"
                  : "bg-white/5 text-zinc-500"
              )}
            >
              <MonitorSmartphone size={22} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="truncate font-display text-base font-semibold text-white">
                  {device.nickname ?? device.name}
                </h3>
                <Badge tone={device.online ? "online" : "offline"}>
                  {device.online ? "Online" : "Offline"}
                </Badge>
              </div>
              <p className="mt-0.5 text-xs text-zinc-400">
                {device.os} · {device.type} · v{device.version}
              </p>
            </div>
          </button>
          <ChevronRight size={18} className="mt-1 shrink-0 text-zinc-600" />
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <StatTile
            icon={Cpu}
            label="CPU"
            value={cpu === null ? "—" : `${cpu}%`}
            sub={device.stats.cpuModel?.slice(0, 24)}
          />
          <StatTile
            icon={MemoryStick}
            label="RAM"
            value={ram === null ? "—" : `${ram}%`}
            sub={
              device.stats.ramUsed !== null && device.stats.ramTotal !== null
                ? `${device.stats.ramUsed}/${device.stats.ramTotal} GB`
                : undefined
            }
          />
          <StatTile
            icon={HardDrive}
            label="Disk"
            value={disk === null ? "—" : `${disk}%`}
          />
          <StatTile
            icon={Battery}
            label="Battery"
            value={
              device.stats.battery === null || device.stats.battery === undefined
                ? "—"
                : `${Math.round(device.stats.battery)}%${device.stats.batteryCharging ? " ⚡" : ""}`
            }
          />
        </div>

        <div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-white/3 px-3 py-2 text-xs text-zinc-400">
          <span className="flex items-center gap-1.5">
            <Wifi size={12} /> {device.stats.network ?? device.ipAddress ?? "N/A"}
          </span>
          <span>Last seen {formatTime(device.lastSeen)} · up {formatUptime(device.stats.uptime)}</span>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-6">
          {QUICK_ACTIONS.map((action) => {
            const Icon = quickIcons[action.command];
            return (
              <button
                key={action.id}
                onClick={() => void handleAction(action)}
                title={action.label}
                className={cn(
                  "flex flex-col items-center gap-1.5 rounded-xl border py-2.5 text-[11px] font-medium transition-all",
                  action.danger
                    ? "border-danger/20 text-zinc-400 hover:border-danger/50 hover:bg-danger/10 hover:text-danger"
                    : "border-white/8 text-zinc-400 hover:border-primary/40 hover:bg-primary/8 hover:text-primary"
                )}
              >
                <Icon size={16} />
                {action.label}
              </button>
            );
          })}
        </div>
      </Card>
    </motion.div>
  );
}

export function Dashboard() {
  const { isLoading, data: devices } = useDevicesQuery();
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  const selectedId = useDeviceStore((s) => s.selectedDeviceId);
  const selected = useDevice(selectedId);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      {/* Welcome banner */}
      <motion.section
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass relative overflow-hidden rounded-3xl p-6 md:p-8"
      >
        <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-primary/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 right-32 h-48 w-48 rounded-full bg-secondary/20 blur-3xl" />
        <div className="relative">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl font-bold text-white md:text-3xl">
                {greeting}, <span className="text-gradient">{user?.displayName ?? "Commander"}</span>
              </h1>
              <p className="mt-2 text-sm text-zinc-400">
                {selected ? (
                  <>
                    Controlling <span className="font-semibold text-primary">{selected.name}</span> ·{" "}
                    <span className={selected.online ? "text-success" : "text-zinc-500"}>
                      {selected.online ? "online" : "offline"}
                    </span>
                  </>
                ) : devices?.length
                  ? "Select a device from the top bar to begin."
                  : "Pair your first device to get started."}
              </p>
            </div>
            {selected && (
              <div className="flex items-center gap-4">
                <ProgressRing value={selected.stats.battery as number} size={56} stroke={6} />
              </div>
            )}
          </div>
        </div>
      </motion.section>

      {/* Devices */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-sm font-semibold uppercase tracking-[0.15em] text-zinc-400">
            Your Devices
          </h2>
          <button
            onClick={() => navigate("/pair")}
            className="flex items-center gap-1.5 text-sm font-medium text-primary transition-colors hover:text-primary/70"
          >
            <Plus size={15} /> Add device
          </button>
        </div>

        {isLoading ? (
          <div className="grid gap-4 md:grid-cols-2">
            <DeviceCardSkeleton />
            <DeviceCardSkeleton />
          </div>
        ) : devices && devices.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-2">
            {devices.map((device, i) => (
              <DeviceCard key={device.id} device={device} index={i} />
            ))}
          </div>
        ) : (
          <Card>
            <EmptyState
              icon={MonitorSmartphone}
              title="No devices yet"
              description="Install the Nexus Control agent on your Windows PC, then pair it here with a 6-digit code or QR scan."
              action={{ label: "Pair a device", onClick: () => navigate("/pair") }}
            />
          </Card>
        )}
      </section>
    </div>
  );
}
