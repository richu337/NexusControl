import { useEffect, useRef, useState } from "react";
import {
  Folder,
  File,
  ArrowLeft,
  Home,
  Upload,
  Download,
  Plus,
  RefreshCw,
  Trash2,
  Pencil,
  Copy,
  Scissors,
  HardDrive,
  FolderX,
} from "lucide-react";
import { motion } from "framer-motion";
import { onSocketEvent } from "../lib/socket";
import { useDeviceStore } from "../stores/deviceStore";
import { useDevice } from "../hooks/useDevices";
import { useToast } from "../hooks/useToast";
import { Button } from "../components/ui/Button";
import { EmptyState } from "../components/ui/EmptyState";
import { RowSkeleton } from "../components/ui/Skeleton";
import { api } from "../lib/api";
import { formatBytes, formatDateTime } from "../lib/utils";
import type { DriveEntry, FileEntry } from "@nexus/shared";

interface FileListPayload {
  files: {
    drives: DriveEntry[];
    path: string | null;
    entries: FileEntry[];
    parent: string | null;
  };
}

interface DownloadPayload {
  base64?: string;
  sizeBytes?: number;
  name?: string;
  error?: string;
}

export function FileManager() {
  const selectedId = useDeviceStore((s) => s.selectedDeviceId);
  const device = useDevice(selectedId);
  const toast = useToast();

  const [currentPath, setCurrentPath] = useState<string | null>(null);
  const [list, setList] = useState<FileListPayload["files"] | null>(null);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [clipboard, setClipboard] = useState<{ operation: "copy" | "move"; path: string } | null>(null);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    const off = onSocketEvent<FileListPayload>("client:file_list", (payload) => {
      if (payload.files) {
        setList(payload.files);
        setCurrentPath(payload.files.path);
      }
      setLoading(false);
    });
    return off;
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    void requestList(currentPath);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  const requestList = async (path: string | null) => {
    if (!selectedId) return;
    setLoading(true);
    try {
      await api.post("/files/list", { deviceId: selectedId, path });
    } catch (err) {
      setLoading(false);
      toast.error("Could not list files", (err as Error).message);
    }
  };

  const operate = async (operation: string, path: string, target?: string, query?: string) => {
    if (!selectedId) return;
    try {
      await api.post("/files/operate", { deviceId: selectedId, operation, path, target, query });
      setTimeout(() => void requestList(currentPath), 400);
    } catch (err) {
      toast.error("Operation failed", (err as Error).message);
    }
  };

  const download = async (entry: FileEntry) => {
    if (!selectedId) return;
    const requestId = `dl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const handler = onSocketEvent<DownloadPayload & { requestId?: string }>("client:file_download", (payload) => {
      if (payload.requestId !== requestId) return;
      handler();
      if (payload.error) {
        toast.error("Download failed", payload.error);
        return;
      }
      if (payload.base64) {
        const bytes = Uint8Array.from(atob(payload.base64), (c) => c.charCodeAt(0));
        const blob = new Blob([bytes], { type: "application/octet-stream" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = entry.name;
        a.click();
        URL.revokeObjectURL(url);
        toast.success(`Downloaded ${entry.name}`);
      }
    });
    try {
      await api.post("/files/download", { deviceId: selectedId, path: entry.path, requestId });
    } catch (err) {
      toast.error("Download failed", (err as Error).message);
    }
  };

  const upload = async (files: FileList | null) => {
    if (!selectedId || !files || files.length === 0) return;
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        const base64 = await readFileAsBase64(file);
        const start = await api.post<{ uploadId: string }>("/files/upload/start", {
          deviceId: selectedId,
          name: file.name,
          sizeBytes: file.size,
        });
        await api.post("/files/upload/data", {
          deviceId: selectedId,
          uploadId: start.uploadId,
          base64,
          destDir: currentPath ?? undefined,
        });
        toast.success(`Uploaded ${file.name}`);
      }
      setTimeout(() => void requestList(currentPath), 800);
    } catch (err) {
      toast.error("Upload failed", (err as Error).message);
    } finally {
      setUploading(false);
    }
  };

  const fileInput = useRef<HTMLInputElement>(null);
  const searchList = search.trim()
    ? list?.entries.filter(
        (e) => e.name.toLowerCase().includes(search.toLowerCase())
      ) ?? []
    : list?.entries ?? [];

  const drives = list?.drives ?? [];

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-white">File Manager</h1>
          <p className="text-sm text-zinc-400">{device?.name ?? "Select a device"}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            className="input-nexus !w-48"
            placeholder="Search…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Button size="sm" variant="ghost" onClick={() => void requestList(currentPath)} loading={loading}>
            <RefreshCw size={14} />
          </Button>
          <Button size="sm" variant="ghost" onClick={() => fileInput.current?.click()} loading={uploading}>
            <Upload size={14} /> Upload
          </Button>
          <input
            ref={fileInput}
            type="file"
            multiple
            hidden
            onChange={(e) => void upload(e.target.files)}
          />
          <Button size="sm" variant="ghost" onClick={() => void operate("mkdir", `${currentPath ?? "C:\\"}\\New Folder`)}>
            <Plus size={14} /> Folder
          </Button>
        </div>
      </div>

      {/* Path breadcrumbs */}
      <div className="glass flex items-center gap-2 overflow-x-auto rounded-xl px-3 py-2 text-sm">
        <button className="flex items-center gap-1 text-zinc-400 hover:text-primary" onClick={() => void requestList(null)}>
          <Home size={14} /> Drives
        </button>
        {currentPath && (
          <>
            <ArrowLeft size={14} className="text-zinc-600" />
            <button className="truncate text-zinc-300 hover:text-primary" onClick={() => void requestList(list?.parent ?? null)}>
              {currentPath}
            </button>
          </>
        )}
        {clipboard && (
          <span className="ml-auto flex items-center gap-2 rounded-full bg-secondary/20 px-3 py-1 text-xs text-secondary">
            {clipboard.operation} · {clipboard.path.split("\\").pop()}
            <button
              onClick={() => void operate(clipboard.operation, clipboard.path, currentPath ?? undefined)}
              className="text-secondary hover:text-white"
            >
              paste →
            </button>
            <button onClick={() => setClipboard(null)} className="text-zinc-400 hover:text-danger">
              ×
            </button>
          </span>
        )}
      </div>

      <div className="glass overflow-hidden rounded-2xl">
        {loading && list === null ? (
          <div className="p-5">
            <RowSkeleton lines={6} />
          </div>
        ) : drives.length > 0 && currentPath === null ? (
          <div className="p-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {drives.map((drive) => (
                <motion.button
                  key={drive.letter}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  onClick={() => void requestList(drive.letter)}
                  className="glass-strong group flex items-center gap-3 rounded-xl px-4 py-4 text-left transition-all hover:border-primary/40"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <HardDrive size={20} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium text-white">{drive.letter}</div>
                    <div className="text-xs text-zinc-500">
                      {drive.label} · {formatBytes(drive.freeBytes)} free / {formatBytes(drive.totalBytes)}
                    </div>
                  </div>
                </motion.button>
              ))}
            </div>
          </div>
        ) : list && list.entries.length === 0 ? (
          <EmptyState
            icon={FolderX}
            title="Empty folder"
            description="No files or folders here yet."
          />
        ) : (
          <div className="p-2">
            {searchList.map((entry) => (
              <div
                key={entry.path}
                className="group flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-white/5"
              >
                {entry.isDirectory ? (
                  <button
                    onClick={() => void requestList(entry.path)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <Folder size={20} className="shrink-0 text-amber-400/80" />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-white">{entry.name}</div>
                      <div className="text-xs text-zinc-500">
                        {formatDateTime(entry.modifiedAt)}
                      </div>
                    </div>
                  </button>
                ) : (
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <File size={20} className="shrink-0 text-zinc-500" />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-white">{entry.name}</div>
                      <div className="text-xs text-zinc-500">
                        {formatBytes(entry.sizeBytes)} · {formatDateTime(entry.modifiedAt)}
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                  {!entry.isDirectory && (
                    <IconBtn title="Download" onClick={() => void download(entry)}>
                      <Download size={15} />
                    </IconBtn>
                  )}
                  <IconBtn
                    title="Copy"
                    onClick={() => setClipboard({ operation: "copy", path: entry.path })}
                  >
                    <Copy size={15} />
                  </IconBtn>
                  <IconBtn
                    title="Move"
                    onClick={() => setClipboard({ operation: "move", path: entry.path })}
                  >
                    <Scissors size={15} />
                  </IconBtn>
                  <IconBtn
                    title="Rename"
                    onClick={() => {
                      const next = window.prompt("Rename to:", entry.name);
                      if (next && next !== entry.name) {
                        void operate("rename", entry.path, next);
                      }
                    }}
                  >
                    <Pencil size={15} />
                  </IconBtn>
                  <IconBtn
                    title="Delete"
                    danger
                    onClick={() => {
                      if (window.confirm(`Delete ${entry.name}?`)) void operate("delete", entry.path);
                    }}
                  >
                    <Trash2 size={15} />
                  </IconBtn>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve((reader.result as string).split(",")[1] ?? "");
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function IconBtn({
  children,
  onClick,
  title,
  danger,
}: {
  children: React.ReactNode;
  onClick: () => void;
  title: string;
  danger?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      title={title}
      className={`rounded-lg p-2 transition-colors ${
        danger ? "text-zinc-500 hover:bg-danger/15 hover:text-danger" : "text-zinc-500 hover:bg-white/10 hover:text-white"
      }`}
    >
      {children}
    </button>
  );
}
