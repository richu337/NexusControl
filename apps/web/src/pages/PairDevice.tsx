import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { QrCode, KeyRound, Camera, ScanLine, Loader2 } from "lucide-react";
import { motion } from "framer-motion";
import jsQR from "jsqr";
import { api } from "../lib/api";
import { useToast } from "../hooks/useToast";
import { Button } from "../components/ui/Button";

interface QrPayload {
  v?: number;
  app?: string;
  deviceId?: string;
  secret?: string;
  code?: string;
}

export function PairDevice() {
  const [mode, setMode] = useState<"code" | "qr">("code");
  const [code, setCode] = useState("");
  const [pairing, setPairing] = useState(false);
  const [scanning, setScanning] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const navigate = useNavigate();
  const toast = useToast();

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setScanning(false);
  }, []);

  const startCamera = useCallback(async () => {
    setScanning(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
    } catch {
      toast.error("Camera unavailable", "Allow camera access to scan a QR code.");
      setScanning(false);
    }
  }, [toast]);

  const pairWithCode = async (theCode: string) => {
    if (theCode.length !== 6) return;
    setPairing(true);
    try {
      await api.post("/pair/approve", { code: theCode });
      toast.success("Device paired!");
      navigate("/");
    } catch (err) {
      toast.error("Pairing failed", (err as Error).message);
    } finally {
      setPairing(false);
    }
  };

  const pairWithQrPayload = async (payload: QrPayload) => {
    if (!payload.code || !payload.deviceId || !payload.secret || payload.app !== "nexus-control") {
      toast.error("Invalid QR code", "This doesn't look like a Nexus Control pairing code.");
      return;
    }
    setPairing(true);
    try {
      await api.post("/pair/qr-validate", { payload: JSON.stringify(payload) });
      toast.success("Device paired!");
      navigate("/");
    } catch (err) {
      toast.error("Pairing failed", (err as Error).message);
    } finally {
      setPairing(false);
    }
  };

  // QR frame scan loop
  useEffect(() => {
    if (!scanning) return;
    let raf = 0;
    const canvas = document.createElement("canvas");
    const loop = () => {
      const video = videoRef.current;
      if (video && video.videoWidth > 0) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (ctx) {
          ctx.drawImage(video, 0, 0);
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const result = jsQR(imageData.data, imageData.width, imageData.height, {
            inversionAttempts: "dontInvert",
          });
          if (result?.data) {
            try {
              const payload = JSON.parse(result.data) as QrPayload;
              stopCamera();
              void pairWithQrPayload(payload);
            } catch {
              // not our QR
            }
          }
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      stopCamera();
    };
  }, [scanning, stopCamera]);

  useEffect(() => stopCamera, [stopCamera]);

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <div>
        <h1 className="font-display text-xl font-bold text-white">Pair a Device</h1>
        <p className="text-sm text-zinc-400">
          On your Windows PC, open the Nexus Control agent and use the pairing code or QR shown in its system tray.
        </p>
      </div>

      {/* Mode selector */}
      <div className="grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-white/4 p-1">
        {(
          [
            { id: "code", label: "Pairing Code", icon: KeyRound },
            { id: "qr", label: "Scan QR", icon: QrCode },
          ] as const
        ).map((m) => (
          <button
            key={m.id}
            onClick={() => {
              setMode(m.id);
              if (m.id === "qr") void startCamera();
              else stopCamera();
            }}
            className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold transition-all ${
              mode === m.id ? "bg-primary/15 text-primary" : "text-zinc-400 hover:text-white"
            }`}
          >
            <m.icon size={16} />
            {m.label}
          </button>
        ))}
      </div>

      {mode === "code" ? (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass rounded-2xl p-6"
        >
          <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
            6-digit pairing code
          </label>
          <input
            className="input-nexus text-center font-display text-3xl tracking-[0.5em]"
            inputMode="numeric"
            maxLength={6}
            placeholder="••••••"
            value={code}
            onChange={(e) => {
              const digits = e.target.value.replace(/\D/g, "").slice(0, 6);
              setCode(digits);
              if (digits.length === 6) void pairWithCode(digits);
            }}
          />
          <div className="mt-3 flex items-center gap-2 rounded-xl bg-primary/8 px-3 py-2.5 text-xs text-primary">
            <ScanLine size={14} />
            Enter the code shown in the tray menu → "Pairing code" on your PC.
          </div>
          <Button className="mt-4 w-full" onClick={() => void pairWithCode(code)} disabled={code.length !== 6} loading={pairing}>
            Pair Device
          </Button>
        </motion.div>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass relative overflow-hidden rounded-2xl"
        >
          {scanning ? (
            <>
              <video ref={videoRef} className="aspect-square w-full object-cover" muted playsInline />
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="h-48 w-48 rounded-2xl border-2 border-primary/70 shadow-glow" />
              </div>
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2">
                <Button size="sm" variant="danger" onClick={stopCamera}>
                  Stop camera
                </Button>
              </div>
            </>
          ) : (
            <button
              onClick={() => void startCamera()}
              className="flex aspect-square w-full flex-col items-center justify-center gap-3 text-zinc-500 hover:text-primary"
            >
              <Camera size={40} />
              <span className="text-sm">Start camera to scan</span>
            </button>
          )}
          {pairing && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/60 backdrop-blur-sm">
              <Loader2 size={28} className="animate-spin text-primary" />
            </div>
          )}
        </motion.div>
      )}

      <div className="rounded-2xl border border-secondary/30 bg-secondary/8 p-4">
        <h3 className="font-display text-sm font-semibold text-secondary">Trouble pairing?</h3>
        <ol className="mt-2 list-inside list-decimal space-y-1 text-sm text-zinc-400">
          <li>Install and run the Nexus Control agent on the Windows PC.</li>
          <li>Look for the Nexus Control icon in the system tray (bottom-right).</li>
          <li>Open the tray menu → <span className="text-white">Pairing code</span>.</li>
          <li>Enter that 6-digit code here (or scan its QR from the tray).</li>
          <li>Approve the pairing — done.</li>
        </ol>
      </div>
    </div>
  );
}
