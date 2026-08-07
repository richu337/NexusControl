import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, ChevronDown, Wifi, WifiOff } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useDeviceStore } from "../../stores/deviceStore";
import { useAuthStore } from "../../stores/authStore";
import { useDevicesQuery } from "../../hooks/useDevices";
import { onSocketEvent, socketReady } from "../../lib/socket";
import { cn } from "../../lib/utils";

export function Topbar() {
  const navigate = useNavigate();
  const devices = useDeviceStore((s) => s.devices);
  const selectedDeviceId = useSelectedDevice();
  const user = useAuthStore((s) => s.user);
  const [online, setOnline] = useState(socketReady());

  useDevicesQuery();
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<Array<{ id: number; title: string; body?: string; type: string }>>([]);

  useEffect(() => {
    const off = onSocketEvent("client:notification", (raw) => {
      const n = raw as { title: string; body?: string; type: string };
      setNotifications((prev) => [...prev, { ...n, id: Date.now() }].slice(-8));
    });
    const timer = setInterval(() => setOnline(socketReady()), 5000);
    return () => {
      off();
      clearInterval(timer);
    };
  }, []);

  const selected = devices.find((d) => d.id === selectedDeviceId);
  const onlineCount = devices.filter((d) => d.online).length;

  return (
    <header className="sticky top-0 z-30 border-b border-white/8 bg-black/25 px-4 backdrop-blur-xl md:px-8">
      <div className="flex h-16 items-center gap-4">
        {/* Device selector */}
        <div className="relative">
          <button
            onClick={() => setOpen((v) => !v)}
            className="glass-strong flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors hover:border-primary/30"
          >
            {selected ? (
              <span
                className={cn("dot", selected.online ? "dot-online" : "dot-offline")}
                style={{ position: "relative" }}
              />
            ) : (
              <WifiOff size={16} className="text-zinc-500" />
            )}
            <span className="max-w-[160px] truncate font-medium text-white">
              {selected?.name ?? (devices.length ? "Select device" : "No devices")}
            </span>
            <ChevronDown size={15} className="text-zinc-500" />
          </button>

          <AnimatePresence>
            {open && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.98 }}
                  className="glass-strong absolute left-0 z-50 mt-2 w-72 overflow-hidden rounded-2xl shadow-card"
                >
                  <div className="border-b border-white/8 px-4 py-3">
                    <div className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                      Devices · {onlineCount} online
                    </div>
                  </div>
                  <div className="max-h-72 overflow-y-auto p-1.5">
                    {devices.length === 0 && (
                      <div className="px-3 py-6 text-center text-sm text-zinc-500">
                        No paired devices yet.
                        <button className="mt-2 block w-full text-primary" onClick={() => { setOpen(false); navigate("/pair"); }}>
                          Add a device
                        </button>
                      </div>
                    )}
                    {devices.map((device) => (
                      <button
                        key={device.id}
                        onClick={() => {
                          useDeviceStore.getState().setSelectedDevice(device.id);
                          setOpen(false);
                        }}
                        className={cn(
                          "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-white/6",
                          device.id === selectedDeviceId && "bg-primary/10"
                        )}
                      >
                        <span className={cn("dot", device.online ? "dot-online" : "dot-offline")} style={{ position: "relative" }} />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-medium text-white">{device.name}</div>
                          <div className="text-xs text-zinc-500">
                            {device.os} · {device.online ? "online" : "offline"}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </div>

        {/* Connection indicator */}
        <div className="hidden items-center gap-2 rounded-full border border-white/8 px-3 py-1 text-xs text-zinc-400 sm:flex">
          {online ? <Wifi size={13} className="text-success" /> : <WifiOff size={13} className="text-warning" />}
          {online ? "Realtime connected" : "Realtime offline"}
        </div>

        <div className="ml-auto flex items-center gap-3">
          {/* Notifications */}
          <div className="relative">
            <button className="glass-strong relative rounded-xl p-2.5 text-zinc-300 transition-colors hover:text-white">
              <Bell size={17} />
              {notifications.length > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[9px] font-bold text-black">
                  {notifications.length}
                </span>
              )}
            </button>
            <AnimatePresence>
              {notifications.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 8 }}
                  className="glass-strong absolute right-0 z-50 mt-2 w-80 rounded-2xl p-2 shadow-card"
                >
                  {notifications.map((n) => (
                    <div key={n.id} className="rounded-xl px-3 py-2 text-sm hover:bg-white/6">
                      <div className="font-medium text-white">{n.title}</div>
                      {n.body && <div className="text-xs text-zinc-400">{n.body}</div>}
                    </div>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* User */}
          <button className="flex items-center gap-2.5 rounded-xl px-1 py-1 transition-colors hover:bg-white/6">
            {user?.photoURL ? (
              <img src={user.photoURL} alt="" className="h-8 w-8 rounded-full" />
            ) : (
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-primary/30 to-secondary/40 font-display text-xs font-bold text-white">
                {user?.displayName?.[0] ?? user?.email?.[0]?.toUpperCase() ?? "?"}
              </div>
            )}
            <span className="hidden max-w-[140px] truncate text-sm font-medium text-white lg:block">
              {user?.displayName ?? user?.email}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}

function useSelectedDevice(): string | null {
  return useDeviceStore((s) => s.selectedDeviceId);
}
