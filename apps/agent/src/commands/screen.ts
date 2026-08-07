import { runPowerShell } from "../powershell.js";

export interface CapturedImage {
  base64: string;
  mimeType: string;
  width: number;
  height: number;
}

const SCREENSHOT_SCRIPT = `
Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.Windows.Forms
$bounds = [System.Windows.Forms.SystemInformation]::VirtualScreen
$width = $bounds.Width
$height = $bounds.Height
$bitmap = New-Object System.Drawing.Bitmap($width, $height)
$graphics = [System.Drawing.Graphics]::FromImage($bitmap)
$graphics.CopyFromScreen($bounds.X, $bounds.Y, 0, 0, $bitmap.Size)
$stream = New-Object System.IO.MemoryStream
$quality = $args[0]
$encoderParams = New-Object System.Drawing.Imaging.EncoderParameters(1)
$encoderParams.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, $quality)
$jpegCodec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
$bitmap.Save($stream, $jpegCodec, $encoderParams)
$base64 = [System.Convert]::ToBase64String($stream.ToArray())
$graphics.Dispose()
$bitmap.Dispose()
$stream.Dispose()
Write-Output $base64
`;

/**
 * Captures the primary screen as a JPEG encoded as a base64 string.
 * Quality ranges 1..100; lower = smaller payloads for streaming.
 */
export async function captureScreen(quality = 70): Promise<CapturedImage> {
  const result = await runPowerShell(`$args = @(${quality})\n${SCREENSHOT_SCRIPT}`, {
    timeoutMs: 30_000,
  });
  if (result.code !== 0 || !result.stdout) {
    throw new Error(result.stderr || "Failed to capture screen");
  }
  return { base64: result.stdout, mimeType: "image/jpeg", width: 0, height: 0 };
}

export type FrameCallback = (frame: { base64: string; timestamp: number }) => void;

/**
 * Simple frame pump that captures the screen at a fixed interval until stopped.
 */
export async function startStreaming(options: {
  quality: number;
  fps: number;
  onFrame: FrameCallback;
}): Promise<{ stop: () => void }> {
  const { quality, fps, onFrame } = options;
  const interval = Math.max(100, Math.round(1000 / Math.max(1, fps)));
  let running = true;
  let capturing = false;

  const tick = async (): Promise<void> => {
    if (!running || capturing) return;
    capturing = true;
    try {
      const img = await captureScreen(quality);
      if (running) onFrame({ base64: img.base64, timestamp: Date.now() });
    } catch (err) {
      // Skip a dropped frame silently.
    } finally {
      capturing = false;
      if (running) timer = setTimeout(() => void tick(), interval);
    }
  };

  let timer: NodeJS.Timeout = setTimeout(() => void tick(), 0);

  return {
    stop: () => {
      running = false;
      clearTimeout(timer);
    },
  };
}
