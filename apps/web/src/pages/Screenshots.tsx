import { useCallback, useEffect, useState } from "react";
import { Camera, Trash2, Download, RefreshCw, Save } from "lucide-react";
import { motion } from "framer-motion";
import { onSocketEvent } from "../lib/socket";
import { useDeviceStore } from "../stores/deviceStore";
import { useDevice } from "../hooks/useDevices";
import { useCommands } from "../hooks/useCommands";
import { useToast } from "../hooks/useToast";
import { Button } from "../components/ui/Button";
import { EmptyState } from "../components/ui/EmptyState";
import { Modal } from "../components/ui/Modal";
import { api } from "../lib/api";
import { formatDateTime } from "../lib/utils";

interface ScreenshotEvent {
  deviceId: string;
  base64: string;
  mimeType: string;
  capturedAt: number;
}

interface StoredScreenshot {
  id: string;
  deviceId: string;
  deviceName: string;
  createdAt: number;
}

export function Screenshots() {
  const selectedId = useDeviceStore((s) => s.selectedDeviceId);
  const device = useDevice(selectedId);
  const { dispatch } = useCommands(selectedId);
  const toast = useToast();

  const [latest, setLatest] = useState<ScreenshotEvent | null>(null);
  const [saved, setSaved] = useState<StoredScreenshot[]>([]);
  const [capturing, setCapturing] = useState(false);
  const [viewing, setViewing] = useState<ScreenshotEvent | null>(null);

  const refreshSaved = useCallback(async () => {
    try {
      const data = await api.get<{ screenshots: StoredScreenshot[] }>("/screenshots");
      setSaved(data.screenshots);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    void refreshSaved();
    const off = onSocketEvent<ScreenshotEvent>("client:screenshot", (payload) => {
      setLatest(payload);
      setViewing(payload);
    });
    return off;
  }, [refreshSaved]);

  const capture = async () => {
    setCapturing(true);
    try {
      await dispatch({ kind: "screen", command: { action: "capture", quality: 80 } });
      toast.info("Capturing…");
    } catch (err) {
      toast.error("Capture failed", (err as Error).message);
    } finally {
      setCapturing(false);
    }
  };

  const saveToStorage = async (shot: ScreenshotEvent) => {
    try {
      const fileId = `${crypto.randomUUID()}`;
      await api.post("/screenshots/register", {
        fileId,
        deviceId: shot.deviceId,
        deviceName: device?.name ?? "Device",
        base64: shot.base64,
      });
      toast.success("Saved");
      await refreshSaved();
    } catch (err) {
      toast.error("Could not save", (err as Error).message);
    }
  };

  const deleteSaved = async (shot: StoredScreenshot) => {
    if (!window.confirm("Delete this screenshot?")) return;
    try {
      await api.delete(`/screenshots/${shot.id}`);
      setSaved((prev) => prev.filter((s) => s.id !== shot.id));
      toast.success("Deleted");
    } catch (err) {
      toast.error("Delete failed", (err as Error).message);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-white">Screenshots</h1>
          <p className="text-sm text-zinc-400">Capture the remote desktop and save snapshots</p>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="ghost" onClick={() => void refreshSaved()}>
            <RefreshCw size={14} /> Refresh
          </Button>
          <Button size="sm" onClick={() => void capture()} loading={capturing} disabled={!selectedId}>
            <Camera size={14} /> Capture
          </Button>
        </div>
      </div>

      {latest && (
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          className="glass overflow-hidden rounded-2xl"
        >
          <div className="flex items-center justify-between border-b border-white/8 px-5 py-3">
            <div>
              <span className="font-display text-sm font-semibold text-white">Latest capture</span>
              <span className="ml-2 text-xs text-zinc-500">{formatDateTime(latest.capturedAt)}</span>
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="ghost" onClick={() => void saveToStorage(latest)}>
                <Save size={14} /> Save
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setViewing(latest)}>
                <Download size={14} /> View
              </Button>
            </div>
          </div>
          <img
            src={`data:${latest.mimeType};base64,${latest.base64}`}
            alt="Latest screenshot"
            className="max-h-96 w-full object-contain bg-black/30"
            onClick={() => setViewing(latest)}
          />
        </motion.div>
      )}

      <section>
        <h2 className="mb-4 font-display text-sm font-semibold uppercase tracking-[0.15em] text-zinc-400">
          Saved Screenshots
        </h2>
        {saved.length === 0 ? (
          <div className="glass rounded-2xl">
            <EmptyState
              icon={Camera}
              title="No saved screenshots"
              description="Capture a screenshot and save it to see it here."
            />
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {saved.map((shot) => (
              <motion.div
                key={shot.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                className="glass group overflow-hidden rounded-2xl"
              >
                <div className="flex aspect-video items-center justify-center bg-black/30">
                  <ScreenshotThumb shot={shot} />
                </div>
                <div className="flex items-center justify-between px-3 py-2.5">
                  <div className="min-w-0">
                    <div className="truncate text-xs text-zinc-300">{shot.deviceName}</div>
                    <div className="text-[10px] text-zinc-500">{formatDateTime(shot.createdAt)}</div>
                  </div>
                  <button
                    onClick={() => void deleteSaved(shot)}
                    className="rounded-lg p-1.5 text-zinc-500 transition-colors hover:bg-danger/15 hover:text-danger"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </section>

      <Modal
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        title="Screenshot"
        size="lg"
        footer={
          viewing ? (
            <Button variant="ghost" onClick={() => void saveToStorage(viewing)}>
              <Save size={15} /> Save
            </Button>
          ) : undefined
        }
      >
        {viewing && (
          <img
            src={`data:${viewing.mimeType};base64,${viewing.base64}`}
            alt="Screenshot preview"
            className="max-h-[70vh] w-full rounded-xl object-contain bg-black/40"
          />
        )}
      </Modal>
    </div>
  );
}

function ScreenshotThumb({ shot }: { shot: StoredScreenshot }) {
  const [base64, setBase64] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api
      .get<{ base64: string }>(`/screenshots/${shot.id}/image`)
      .then((data) => {
        if (!cancelled) setBase64(data.base64);
      })
      .catch(() => {
        if (!cancelled) setBase64(null);
      });
    return () => {
      cancelled = true;
    };
  }, [shot.id]);

  return (
    <img
      src={base64 ? `data:image/jpeg;base64,${base64}` : undefined}
      alt={shot.id}
      className="h-full w-full object-cover"
      loading="lazy"
    />
  );
}
