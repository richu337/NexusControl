import { createHash } from "node:crypto";
import { createWriteStream } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pipeline } from "node:stream/promises";
import { spawn } from "node:child_process";
import { AGENT_VERSION } from "@nexus/shared";
import { logger } from "./logger.js";

export interface UpdateManifest {
  version: string;
  url: string;
  sha256?: string;
  notes?: string;
}

function compareVersions(a: string, b: string): number {
  const pa = a.split(".").map((n) => parseInt(n, 10) || 0);
  const pb = b.split(".").map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const x = pa[i] ?? 0;
    const y = pb[i] ?? 0;
    if (x !== y) return x - y;
  }
  return 0;
}

/**
 * Polls the update manifest served on the static host. When a newer version is
 * found the installer is downloaded to the temp folder, verified (SHA-256 when
 * provided) and launched silently. Returns true when an update was installed so
 * the caller can exit and let the installer take over.
 */
export async function checkForUpdate(
  manifestUrl: string,
  onInstalling?: () => void
): Promise<boolean> {
  if (!manifestUrl) return false;

  let manifest: UpdateManifest;
  try {
    const res = await fetch(manifestUrl);
    if (!res.ok) return false;
    manifest = (await res.json()) as UpdateManifest;
  } catch (err) {
    logger.warn("Update check failed", { error: (err as Error).message });
    return false;
  }

  if (!manifest?.version || !manifest?.url) return false;
  if (compareVersions(manifest.version, AGENT_VERSION) <= 0) return false;
  logger.info("Update available", { from: AGENT_VERSION, to: manifest.version });

  try {
    const file = join(tmpdir(), `NexusControlAgent-${manifest.version}-setup.exe`);
    const download = await fetch(manifest.url);
    if (!download.ok || !download.body) {
      logger.warn("Update download failed", { status: download.status });
      return false;
    }
    await pipeline(download.body as never, createWriteStream(file));

    if (manifest.sha256) {
      const buf = await import("node:fs/promises").then((m) => m.readFile(file));
      const hash = createHash("sha256").update(buf).digest("hex");
      if (hash.toLowerCase() !== manifest.sha256.toLowerCase()) {
        logger.error("Update checksum mismatch, refusing to install");
        return false;
      }
    }

    onInstalling?.();
    const child = spawn(file, ["/VERYSILENT", "/SUPPRESSMSGBOXES", "/NORESTART"], {
      detached: true,
      stdio: "ignore",
      windowsHide: true,
    });
    child.unref();
    logger.info("Update installer launched", { version: manifest.version });
    return true;
  } catch (err) {
    logger.error("Update install failed", { error: (err as Error).message });
    return false;
  }
}
