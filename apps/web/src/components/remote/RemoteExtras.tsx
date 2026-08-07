import { useEffect, useState } from "react";
import {
  Play,
  SkipForward,
  SkipBack,
  Volume2,
  VolumeX,
  Volume1,
  Volume,
  Globe,
  Copy,
  ClipboardPaste,
  Trash2,
  RefreshCw,
} from "lucide-react";
import { useCommands } from "../../hooks/useCommands";
import { onSocketEvent } from "../../lib/socket";
import type { ProcessInfo } from "@nexus/shared";
import { Button } from "../ui/Button";
import { cn } from "../../lib/utils";

export function MediaControls({ deviceId }: { deviceId: string }) {
  const { dispatch } = useCommands(deviceId);
  const [volume, setVolume] = useState(50);
  const [muted, setMuted] = useState(false);

  const send = (action: "playpause" | "next" | "previous" | "volume_up" | "volume_down" | "mute") => {
    void dispatch({ kind: "media", command: { action } }).catch(() => undefined);
  };

  const button =
    "glass-strong flex flex-col items-center gap-2 rounded-xl py-4 text-white transition-all hover:border-primary/40 hover:bg-primary/8";

  return (
    <div className="space-y-4">
      <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-white">Media</h3>
      <div className="grid grid-cols-3 gap-2">
        <button className={button} onClick={() => send("previous")}>
          <SkipBack size={20} /> Prev
        </button>
        <button className={button} onClick={() => send("playpause")}>
          <Play size={20} /> Play/Pause
        </button>
        <button className={button} onClick={() => send("next")}>
          <SkipForward size={20} /> Next
        </button>
      </div>

      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <button className={button} onClick={() => send("volume_down")}>
            <Volume1 size={20} /> Volume −
          </button>
          <button className={button} onClick={() => send("volume_up")}>
            <Volume2 size={20} /> Volume +
          </button>
        </div>
        <div className="flex items-center gap-3">
          <button
            className="glass-strong rounded-xl p-2.5 text-white transition-colors hover:border-primary/40"
            onClick={() => {
              setMuted((m) => !m);
              send("mute");
            }}
          >
            {muted ? <VolumeX size={18} /> : <Volume size={18} />}
          </button>
          <input
            type="range"
            min={0}
            max={100}
            value={volume}
            onChange={(e) => {
              const v = Number(e.target.value);
              setVolume(v);
              const diff = v - 50;
              void dispatch({
                kind: "media",
                command: { action: "volume_up", value: Math.round(diff / 5) },
              }).catch(() => undefined);
            }}
            className="flex-1 accent-cyan-400"
          />
          <span className="w-10 text-right font-mono text-xs text-primary">{volume}%</span>
        </div>
      </div>
    </div>
  );
}

export function BrowserControl({ deviceId }: { deviceId: string }) {
  const { dispatch } = useCommands(deviceId);
  const [url, setUrl] = useState("");

  const openUrl = () => {
    if (!url.trim()) return;
    void dispatch({
      kind: "browser",
      command: { action: "open_url", url: url.trim() },
    }).catch(() => undefined);
    setUrl("");
  };

  return (
    <div className="space-y-4">
      <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-white">Browser</h3>
      <div className="flex gap-2">
        <input
          className="input-nexus"
          placeholder="https://example.com"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && openUrl()}
        />
        <Button onClick={openUrl} disabled={!url.trim()}>
          <Globe size={15} /> Open
        </Button>
      </div>
      <Button
        variant="ghost"
        className="w-full"
        onClick={() =>
          void dispatch({ kind: "browser", command: { action: "open_browser" } }).catch(() => undefined)
        }
      >
        Open default browser
      </Button>
    </div>
  );
}

export function AppManager({ deviceId }: { deviceId: string }) {
  const { dispatch } = useCommands(deviceId);
  const [processes, setProcesses] = useState<ProcessInfo[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");

  useEffect(() => {
    const off = onSocketEvent<{ processes: ProcessInfo[] }>("client:process_list", (payload) => {
      setProcesses(payload.processes ?? []);
      setLoading(false);
    });
    return off;
  }, []);

  const refresh = () => {
    setLoading(true);
    void dispatch({ kind: "app", command: { action: "list" } }).catch(() => {
      setLoading(false);
    });
  };

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 10_000);
    return () => clearInterval(t);
  }, [deviceId]);

  const kill = (proc: ProcessInfo) => {
    void dispatch({ kind: "app", command: { action: "kill", pid: proc.pid } }).catch(() => undefined);
    setProcesses((prev) => prev.filter((p) => p.pid !== proc.pid));
  };

  const filtered = processes.filter(
    (p) =>
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      (p.windowTitle ?? "").toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-white">
          Running Applications
        </h3>
        <Button size="sm" variant="ghost" onClick={refresh} loading={loading}>
          <RefreshCw size={14} /> Refresh
        </Button>
      </div>
      <input
        className="input-nexus"
        placeholder="Search processes…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <div className="max-h-80 space-y-1.5 overflow-y-auto pr-1">
        {filtered.length === 0 && !loading && (
          <p className="py-8 text-center text-sm text-zinc-500">No processes found</p>
        )}
        {filtered.map((proc) => (
          <div
            key={proc.pid}
            className="flex items-center gap-3 rounded-xl border border-white/8 bg-white/4 px-3 py-2.5"
          >
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium text-white">
                {proc.windowTitle || proc.name}
              </div>
              <div className="text-xs text-zinc-500">
                {proc.name} · PID {proc.pid} · {proc.memoryMB ?? 0} MB
              </div>
            </div>
            <button
              onClick={() => kill(proc)}
              className="rounded-lg p-2 text-zinc-500 transition-colors hover:bg-danger/15 hover:text-danger"
              title="Kill process"
            >
              <Trash2 size={16} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ClipboardPanel({ deviceId }: { deviceId: string }) {
  const { dispatch } = useCommands(deviceId);
  const [remoteText, setRemoteText] = useState<string | null>(null);
  const [text, setText] = useState("");

  useEffect(() => {
    const off = onSocketEvent<{ text: string }>("client:clipboard", (payload) => {
      setRemoteText(payload.text);
    });
    return off;
  }, []);

  const readRemote = () => {
    void dispatch({ kind: "clipboard_read" }).catch(() => undefined);
  };

  const sendLocal = async () => {
    await dispatch({ kind: "clipboard_write", text }).catch(() => undefined);
    setText("");
  };

  return (
    <div className="space-y-4">
      <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-white">Clipboard</h3>
      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <label className="text-xs font-medium uppercase tracking-wider text-zinc-400">Remote clipboard</label>
          <Button size="sm" variant="ghost" onClick={readRemote}>
            <Copy size={14} /> Read
          </Button>
        </div>
        <div
          className={cn(
            "min-h-[72px] rounded-xl border border-white/10 bg-white/4 p-3 text-sm",
            remoteText ? "text-zinc-300" : "text-zinc-600"
          )}
        >
          {remoteText === null ? "Press Read to fetch the clipboard from the remote device." : remoteText || "(empty)"}
        </div>
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-zinc-400">
          Send to remote
        </label>
        <textarea
          className="input-nexus min-h-[96px] resize-y"
          placeholder="Paste or type text to place on the remote clipboard…"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <Button className="mt-2" onClick={() => void sendLocal()} disabled={!text.trim()}>
          <ClipboardPaste size={15} /> Send to remote
        </Button>
      </div>
    </div>
  );
}
