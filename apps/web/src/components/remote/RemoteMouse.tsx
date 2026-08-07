import { useCallback, useRef, useState } from "react";
import { motion } from "framer-motion";
import { useCommands } from "../../hooks/useCommands";
import { cn } from "../../lib/utils";

interface RemoteMouseProps {
  deviceId: string;
}

export function RemoteMouse({ deviceId }: RemoteMouseProps) {
  const { dispatch } = useCommands(deviceId);
  const [sensitivity, setSensitivity] = useState(1);
  const padRef = useRef<HTMLDivElement>(null);
  const lastPos = useRef({ x: 0, y: 0 });
  const dragging = useRef(false);
  const lastSent = useRef(0);

  // Throttle mouse-move packets to ~30/s for smoothness without flooding.
  const sendMove = useCallback(
    (x: number, y: number) => {
      const now = Date.now();
      if (now - lastSent.current < 33) return;
      lastSent.current = now;
      void dispatch({
        kind: "mouse",
        command: {
          type: "move",
          x,
          y,
          screenWidth: 1920,
          screenHeight: 1080,
          sensitivity,
        },
      }).catch(() => undefined);
    },
    [dispatch, sensitivity]
  );

  const onPointerDown = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = padRef.current?.getBoundingClientRect();
    if (!rect) return;
    lastPos.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    void dispatch({
      kind: "mouse",
      command: { type: "click", button: "left", action: "down" },
    }).catch(() => undefined);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const rect = padRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    if (dragging.current) {
      void dispatch({
        kind: "mouse",
        command: { type: "drag", from: lastPos.current, to: { x, y } },
      }).catch(() => undefined);
      lastPos.current = { x, y };
    } else {
      sendMove(x, y);
    }
  };

  const onPointerUp = () => {
    if (dragging.current) {
      dragging.current = false;
      void dispatch({
        kind: "mouse",
        command: { type: "click", button: "left", action: "up" },
      }).catch(() => undefined);
    }
  };

  const click = (button: "left" | "right", action: "click" | "double") => {
    void dispatch({ kind: "mouse", command: { type: "click", button, action } }).catch(() => undefined);
  };

  const scroll = (dy: number) => {
    void dispatch({ kind: "mouse", command: { type: "scroll", dx: 0, dy } }).catch(() => undefined);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-white">Touchpad</h3>
          <p className="text-xs text-zinc-500">Move cursor, drag, and click the remote desktop</p>
        </div>
        <label className="flex items-center gap-2 text-xs text-zinc-400">
          Sensitivity
          <input
            type="range"
            min={0.4}
            max={2.5}
            step={0.1}
            value={sensitivity}
            onChange={(e) => setSensitivity(Number(e.target.value))}
            className="w-24 accent-cyan-400"
          />
          <span className="w-8 font-mono text-primary">{sensitivity.toFixed(1)}×</span>
        </label>
      </div>

      <motion.div
        ref={padRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={onPointerUp}
        className="glass no-select relative h-72 touch-none rounded-2xl border border-white/10"
        whileTap={{ scale: 0.995 }}
      >
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="text-xs uppercase tracking-[0.3em] text-zinc-600">Touchpad</span>
        </div>
      </motion.div>

      <div className="grid grid-cols-3 gap-2">
        <button
          onClick={() => click("left", "click")}
          className="glass-strong rounded-xl py-3 text-sm font-semibold text-white transition-colors hover:border-primary/40"
        >
          Left Click
        </button>
        <button
          onClick={() => click("left", "double")}
          className="glass-strong rounded-xl py-3 text-sm font-semibold text-white transition-colors hover:border-primary/40"
        >
          Double Click
        </button>
        <button
          onClick={() => click("right", "click")}
          className="glass-strong rounded-xl py-3 text-sm font-semibold text-white transition-colors hover:border-primary/40"
        >
          Right Click
        </button>
        <button
          onClick={() => scroll(-1)}
          className={cn("glass-strong rounded-xl py-3 text-sm font-semibold text-white transition-colors hover:border-primary/40")}
        >
          Scroll ↑
        </button>
        <div className="flex items-center justify-center">
          <button
            className={cn(
              "w-full rounded-xl py-3 text-sm font-semibold transition-colors",
              dragging.current
                ? "border border-primary/50 bg-primary/15 text-primary"
                : "glass-strong text-white hover:border-primary/40"
            )}
            onPointerDown={() => (dragging.current = true)}
            onPointerUp={() => (dragging.current = false)}
          >
            Drag
          </button>
        </div>
        <button
          onClick={() => scroll(1)}
          className="glass-strong rounded-xl py-3 text-sm font-semibold text-white transition-colors hover:border-primary/40"
        >
          Scroll ↓
        </button>
      </div>
    </div>
  );
}
