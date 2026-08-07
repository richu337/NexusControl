import { useCallback, useEffect, useRef, useState } from "react";
import { Maximize, Minimize, Camera, Pause, Play } from "lucide-react";
import { motion } from "framer-motion";
import { onSocketEvent, emitSocketEvent } from "../../lib/socket";
import { useCommands } from "../../hooks/useCommands";
import { useToast } from "../../hooks/useToast";
import { cn } from "../../lib/utils";
import { Button } from "../ui/Button";

interface Frame {
  base64: string;
  timestamp: number;
}

interface LiveScreenProps {
  deviceId: string;
}

export function LiveScreen({ deviceId }: LiveScreenProps) {
  const [streaming, setStreaming] = useState(false);
  const [quality, setQuality] = useState(60);
  const [fps, setFps] = useState(10);
  const [fullscreen, setFullscreen] = useState(false);
  const [frame, setFrame] = useState<Frame | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [screenshotting, setScreenshotting] = useState(false);
  const { dispatch } = useCommands(deviceId);
  const toast = useToast();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamActiveRef = useRef(false);

  useEffect(() => {
    const off = onSocketEvent<Frame>("client:screen_stream", (f) => {
      // Accept frames only for the currently streaming device.
      if (!streamActiveRef.current) return;
      setFrame(f);
    });

    return () => {
      off();
      if (streamActiveRef.current) {
        streamActiveRef.current = false;
        emitSocketEvent("client:screen_stream_end", { deviceId });
      }
    };
  }, [deviceId]);

  // Draw frames onto canvas to keep memory bounded (instead of storing raw <img>).
  useEffect(() => {
    if (!frame || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const img = new Image();
    img.onload = () => {
      canvas.width = img.width;
      canvas.height = img.height;
      ctx.drawImage(img, 0, 0);
    };
    img.src = `data:image/jpeg;base64,${frame.base64}`;
  }, [frame]);

  const startStream = useCallback(async () => {
    setConnecting(true);
    streamActiveRef.current = true;
    try {
      await dispatch({
        kind: "screen",
        command: { action: "stream_start", quality, fps },
      });
      setStreaming(true);
      toast.success("Live stream started");
    } catch (err) {
      streamActiveRef.current = false;
      toast.error("Could not start stream", (err as Error).message);
    } finally {
      setConnecting(false);
    }
  }, [dispatch, quality, fps, toast]);

  const stopStream = useCallback(async () => {
    streamActiveRef.current = false;
    try {
      await dispatch({ kind: "screen", command: { action: "stream_stop" } });
      emitSocketEvent("client:screen_stream_end", { deviceId });
    } catch {
      // ignore
    }
    setStreaming(false);
    setFrame(null);
  }, [dispatch, deviceId]);

  const capture = useCallback(async () => {
    setScreenshotting(true);
    try {
      await dispatch({ kind: "screen", command: { action: "capture", quality: 80 } });
      toast.info("Screenshot requested — check the Screenshots tab shortly.");
    } catch (err) {
      toast.error("Screenshot failed", (err as Error).message);
    } finally {
      setScreenshotting(false);
    }
  }, [dispatch, toast]);

  const openFullscreen = () => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen().catch(() => undefined);
      setFullscreen(true);
    } else {
      void document.exitFullscreen();
      setFullscreen(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-white">
            Live Desktop
          </h3>
          <p className="text-xs text-zinc-500">Low-latency screen stream with adjustable quality</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="text-xs text-zinc-400">
            Quality
            <input
              type="range"
              min={10}
              max={100}
              value={quality}
              onChange={(e) => setQuality(Number(e.target.value))}
              disabled={streaming}
              className="ml-2 w-24 accent-cyan-400"
            />
          </label>
          <label className="text-xs text-zinc-400">
            FPS
            <select
              value={fps}
              onChange={(e) => setFps(Number(e.target.value))}
              disabled={streaming}
              className="ml-2 rounded-md border border-white/10 bg-black/40 px-2 py-1 text-xs text-white"
            >
              {[5, 10, 15, 20, 30].map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </label>

          {!streaming ? (
            <Button size="sm" onClick={() => void startStream()} loading={connecting}>
              <Play size={14} /> Start stream
            </Button>
          ) : (
            <Button size="sm" variant="danger" onClick={() => void stopStream()}>
              <Pause size={14} /> Stop
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={() => void capture()} loading={screenshotting}>
            <Camera size={14} /> Screenshot
          </Button>
          <Button size="sm" variant="ghost" onClick={openFullscreen} title="Fullscreen">
            {fullscreen ? <Minimize size={14} /> : <Maximize size={14} />}
          </Button>
        </div>
      </div>

      <motion.div
        layout
        className={cn(
          "glass relative overflow-hidden rounded-2xl",
          !streaming && !frame && "flex min-h-[320px] items-center justify-center"
        )}
      >
        <canvas
          ref={canvasRef}
          className={cn(
            "h-auto w-full",
            streaming && "scanlines",
            !frame && streaming && "hidden"
          )}
        />
        {!frame && streaming && (
          <div className="flex min-h-[320px] items-center justify-center">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          </div>
        )}
        {!frame && !streaming && (
          <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10">
              <Play size={24} className="text-primary" />
            </div>
            <p className="text-sm text-zinc-400">Start the stream to view {deviceId.slice(0, 8)}…</p>
          </div>
        )}
      </motion.div>
    </div>
  );
}
