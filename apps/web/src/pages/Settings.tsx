import { useState } from "react";
import {
  Moon,
  Bell,
  PlugZap,
  Rocket,
  Languages,
  Clock,
  ShieldCheck,
  MonitorSmartphone,
  Pencil,
  Trash2,
} from "lucide-react";
import { motion } from "framer-motion";
import { useAuthStore } from "../stores/authStore";
import { useDevicesQuery, useUpdateDevice, useUnpairDevice } from "../hooks/useDevices";
import { useDeviceStore } from "../stores/deviceStore";
import { useToast } from "../hooks/useToast";
import { Card, CardHeader, CardBody } from "../components/ui/Card";
import { Toggle } from "../components/ui/Toggle";

function SettingRow({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: typeof Moon;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-4">
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/5 text-primary">
          <Icon size={16} />
        </div>
        <div>
          <div className="text-sm font-medium text-white">{title}</div>
          <div className="text-xs text-zinc-500">{description}</div>
        </div>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

export function Settings() {
  const settings = useAuthStore((s) => s.settings);
  const user = useAuthStore((s) => s.user);
  const updateSettings = useAuthStore((s) => s.updateSettings);
  const { data: devices } = useDevicesQuery();
  const updateDevice = useUpdateDevice();
  const unpairDevice = useUnpairDevice();
  const setSelectedDevice = useDeviceStore((s) => s.setSelectedDevice);
  const toast = useToast();

  const [newNickname, setNewNickname] = useState<Record<string, string>>({});

  const patch = (key: keyof NonNullable<typeof settings>, value: unknown) => {
    void updateSettings({ [key]: value } as never).then(() => toast.success("Saved"));
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-xl font-bold text-white">Settings</h1>
        <p className="text-sm text-zinc-400">Configure your account, device, and security preferences</p>
      </div>

      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <Card>
          <CardHeader title="Appearance & Behavior" />
          <CardBody className="divide-y divide-white/5">
            <SettingRow
              icon={Moon}
              title="Theme"
              description="Choose between dark and light interface"
            >
              <div className="flex gap-1 rounded-lg border border-white/10 bg-white/4 p-1">
                {(["dark", "light"] as const).map((theme) => (
                  <button
                    key={theme}
                    onClick={() => patch("theme", theme)}
                    className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                      (settings?.theme ?? "dark") === theme
                        ? "bg-primary/15 text-primary"
                        : "text-zinc-400 hover:text-white"
                    }`}
                  >
                    {theme === "dark" ? "Dark" : "Light"}
                  </button>
                ))}
              </div>
            </SettingRow>

            <SettingRow
              icon={Bell}
              title="Notifications"
              description="Push notifications for device status and activity"
            >
              <Toggle
                checked={settings?.notifications ?? true}
                onChange={(v) => patch("notifications", v)}
              />
            </SettingRow>

            <SettingRow
              icon={PlugZap}
              title="Auto-connect"
              description="Automatically connect to the last selected device"
            >
              <Toggle
                checked={settings?.autoConnect ?? false}
                onChange={(v) => patch("autoConnect", v)}
              />
            </SettingRow>

            <SettingRow
              icon={Rocket}
              title="Startup with Windows"
              description="Auto-launch this dashboard's agent pairing at sign-in"
            >
              <Toggle
                checked={settings?.startupWithWindows ?? false}
                onChange={(v) => patch("startupWithWindows", v)}
              />
            </SettingRow>

            <SettingRow
              icon={Languages}
              title="Language"
              description="Interface language"
            >
              <select
                className="rounded-lg border border-white/10 bg-black/40 px-3 py-1.5 text-xs text-white"
                value={settings?.language ?? "en"}
                onChange={(e) => patch("language", e.target.value)}
              >
                <option value="en">English</option>
                <option value="es">Español</option>
                <option value="de">Deutsch</option>
                <option value="fr">Français</option>
              </select>
            </SettingRow>
          </CardBody>
        </Card>
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
        <Card>
          <CardHeader title="Security" subtitle="Session management and verification" />
          <CardBody className="divide-y divide-white/5">
            <SettingRow
              icon={Clock}
              title="Session timeout"
              description="Automatically sign out after inactivity"
            >
              <select
                className="rounded-lg border border-white/10 bg-black/40 px-3 py-1.5 text-xs text-white"
                value={settings?.sessionTimeoutMinutes ?? 30}
                onChange={(e) => patch("sessionTimeoutMinutes", Number(e.target.value))}
              >
                {[10, 30, 60, 120, 240, 480].map((m) => (
                  <option key={m} value={m}>
                    {m < 60 ? `${m} min` : `${m / 60} h`}
                  </option>
                ))}
              </select>
            </SettingRow>
            <SettingRow
              icon={ShieldCheck}
              title="Sensitive action confirmation"
              description="Always confirm shutdown, restart and deletes"
            >
              <Toggle checked onChange={() => undefined} />
            </SettingRow>
          </CardBody>
        </Card>
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
        <Card>
          <CardHeader
            title="Devices"
            subtitle={`${devices?.length ?? 0} paired device${devices?.length === 1 ? "" : "s"}`}
          />
          <CardBody>
            {devices && devices.length === 0 ? (
              <p className="py-6 text-center text-sm text-zinc-500">No devices paired yet.</p>
            ) : (
              <ul className="divide-y divide-white/5">
                {devices?.map((device) => (
                  <li key={device.id} className="flex items-center gap-3 py-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/5 text-primary">
                      <MonitorSmartphone size={16} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium text-white">
                        {newNickname[device.id] ?? device.nickname ?? device.name}
                      </div>
                      <div className="text-xs text-zinc-500">
                        {device.os} · {device.online ? "online" : "offline"}
                        {device.group ? ` · ${device.group}` : ""}
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        const value = newNickname[device.id] ?? device.nickname ?? device.name;
                        const next = window.prompt("Nickname:", value);
                        if (next) {
                          setNewNickname((prev) => ({ ...prev, [device.id]: next }));
                          void updateDevice.mutateAsync({ deviceId: device.id, patch: { nickname: next } });
                          toast.success("Nickname updated");
                        }
                      }}
                      className="rounded-lg p-2 text-zinc-500 transition-colors hover:bg-white/10 hover:text-white"
                      title="Rename"
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      onClick={() => {
                        const value = device.group ?? "";
                        const next = window.prompt("Group (or empty to clear):", value);
                        if (next !== null) {
                          void updateDevice.mutateAsync({ deviceId: device.id, patch: { group: next || null } });
                          toast.success("Group updated");
                        }
                      }}
                      className="rounded-lg p-2 text-zinc-500 transition-colors hover:bg-white/10 hover:text-white"
                      title="Set group"
                    >
                      <span className="text-xs font-semibold">#</span>
                    </button>
                    <button
                      onClick={async () => {
                        if (!window.confirm(`Unpair ${device.name}? You'll need the agent to reconnect.`)) return;
                        await unpairDevice.mutateAsync(device.id);
                        setSelectedDevice(useDeviceStore.getState().selectedDeviceId ?? "");
                        toast.success("Device unpaired");
                      }}
                      className="rounded-lg p-2 text-zinc-500 transition-colors hover:bg-danger/15 hover:text-danger"
                      title="Unpair"
                    >
                      <Trash2 size={15} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      </motion.div>

      <div className="pb-4 text-center text-xs text-zinc-600">
        Signed in as <span className="text-zinc-400">{user?.email}</span> · Nexus Control v1.0.0
      </div>
    </div>
  );
}
