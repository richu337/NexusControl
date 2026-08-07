import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  MonitorPlay,
  MousePointer2,
  Keyboard,
  Music,
  AppWindow,
  Globe,
  ClipboardList,
  MonitorX,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useDevice } from "../hooks/useDevices";
import { useDeviceStore } from "../stores/deviceStore";
import { Badge } from "../components/ui/Badge";
import { EmptyState } from "../components/ui/EmptyState";
import { LiveScreen } from "../components/remote/LiveScreen";
import { RemoteMouse } from "../components/remote/RemoteMouse";
import { RemoteKeyboard } from "../components/remote/RemoteKeyboard";
import {
  MediaControls,
  BrowserControl,
  AppManager,
  ClipboardPanel,
} from "../components/remote/RemoteExtras";
import { cn } from "../lib/utils";

const TABS = [
  { id: "screen", label: "Live Screen", icon: MonitorPlay },
  { id: "mouse", label: "Mouse", icon: MousePointer2 },
  { id: "keyboard", label: "Keyboard", icon: Keyboard },
  { id: "media", label: "Media", icon: Music },
  { id: "apps", label: "Apps", icon: AppWindow },
  { id: "browser", label: "Browser", icon: Globe },
  { id: "clipboard", label: "Clipboard", icon: ClipboardList },
] as const;

type TabId = (typeof TABS)[number]["id"];

export function RemoteControl() {
  const [tab, setTab] = useState<TabId>("screen");
  const selectedId = useDeviceStore((s) => s.selectedDeviceId);
  const device = useDevice(selectedId);
  const navigate = useNavigate();

  if (!device) {
    return (
      <div className="mx-auto max-w-3xl">
        <div className="glass rounded-2xl">
          <EmptyState
            icon={MonitorX}
            title="No device selected"
            description="Pick a device from the top bar, then come back to control it remotely."
            action={{ label: "Go to Dashboard", onClick: () => navigate("/") }}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-white">{device.name}</h1>
          <div className="mt-1 flex items-center gap-2">
            <Badge tone={device.online ? "online" : "offline"}>
              {device.online ? "Online" : "Offline"}
            </Badge>
            {!device.online && (
              <span className="text-xs text-zinc-500">
                Commands will be queued until the device reconnects.
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="scrollbar-none flex gap-1.5 overflow-x-auto pb-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              "flex shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-medium transition-all",
              tab === t.id
                ? "border-primary/40 bg-primary/12 text-primary shadow-glow"
                : "border-white/8 bg-white/3 text-zinc-400 hover:border-white/20 hover:text-white"
            )}
          >
            <t.icon size={15} />
            {t.label}
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={tab}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.18 }}
        >
          <div className="glass rounded-2xl p-5">
            {tab === "screen" && <LiveScreen deviceId={device.id} />}
            {tab === "mouse" && <RemoteMouse deviceId={device.id} />}
            {tab === "keyboard" && <RemoteKeyboard deviceId={device.id} />}
            {tab === "media" && <MediaControls deviceId={device.id} />}
            {tab === "apps" && <AppManager deviceId={device.id} />}
            {tab === "browser" && <BrowserControl deviceId={device.id} />}
            {tab === "clipboard" && <ClipboardPanel deviceId={device.id} />}
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
