import { join, basename } from "node:path";
import { writeFileSync, createWriteStream, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { runPowerShell, runPowerShellJson } from "../powershell.js";
import { sanitizeScriptArg } from "../win32.js";
import type { DriveEntry, FileEntry } from "@nexus/shared";

export interface FileListResult {
  drives: DriveEntry[];
  path: string | null;
  entries: FileEntry[];
  parent: string | null;
}

export async function listFiles(path: string | null): Promise<FileListResult> {
  if (!path) {
    const result = await runPowerShellJson<DriveEntry[]>(
      `Get-PSDrive -PSProvider FileSystem | ForEach-Object {
         $dt = Get-CimInstance Win32_LogicalDisk -Filter "DeviceID='$($_.Root)'"
         $label = if ($dt) { $dt.VolumeName } else { "" }
         $type = "fixed"
         if ($dt) {
           switch ($dt.DriveType) {
             2 { $type = "removable" }
             4 { $type = "network" }
             5 { $type = "optical" }
             default { $type = "fixed" }
           }
         }
         $total = $_.Used + $_.Free
         [pscustomobject]@{
           letter = $_.Root
           label = if ($label) { $label } else { $_.Name }
           type = $type
           totalBytes = if ($total) { $total } else { 0 }
           freeBytes = if ($_.Free) { $_.Free } else { 0 }
         }
       }`,
      { timeoutMs: 20_000 }
    );
    return { drives: result.ok ? (result.data ?? []) : [], path: null, entries: [], parent: null };
  }

  const safe = sanitizeScriptArg(path);
  const result = await runPowerShellJson<FileEntry[]>(
    `Get-ChildItem -LiteralPath '${safe}' -Force -ErrorAction SilentlyContinue | ForEach-Object {
       [pscustomobject]@{
         name = $_.Name
         path = $_.FullName
         isDirectory = $_.PSIsContainer
         sizeBytes = if ($_.PSIsContainer) { $null } else { $_.Length }
         modifiedAt = if ($_.LastWriteTime) { ([DateTimeOffset]$_.LastWriteTime).ToUnixTimeMilliseconds() } else { $null }
         extension = if ($_.PSIsContainer) { $null } else { $_.Extension }
       }
     } | Sort-Object isDirectory -Descending, name`,
    { timeoutMs: 25_000 }
  );

  const parent = await runPowerShellJson<{ parent: string | null }>(
    `$p = (Split-Path -Parent '${safe}')
     [pscustomobject]@{ parent = if ($p) { $p } else { $null } }`
  );

  return {
    drives: [],
    path,
    entries: result.ok ? (result.data ?? []) : [],
    parent: parent.ok ? parent.data?.parent ?? null : null,
  };
}

export async function operateFile(operation: string, path: string, target?: string, query?: string): Promise<void> {
  const safePath = sanitizeScriptArg(path);
  const safeTarget = target ? sanitizeScriptArg(target) : "";
  const safeQuery = query ? sanitizeScriptArg(query) : "";

  switch (operation) {
    case "rename":
      if (!safeTarget) throw new Error("Target name required");
      await runPowerShell(`Rename-Item -LiteralPath '${safePath}' -NewName '${safeTarget}' -Force`);
      break;
    case "delete":
      await runPowerShell(`Remove-Item -LiteralPath '${safePath}' -Recurse -Force`);
      break;
    case "mkdir":
      await runPowerShell(`New-Item -ItemType Directory -Path '${safePath}' -Force`);
      break;
    case "copy":
      if (!safeTarget) throw new Error("Destination required");
      await runPowerShell(`Copy-Item -LiteralPath '${safePath}' -Destination '${safeTarget}' -Recurse -Force`);
      break;
    case "move":
      if (!safeTarget) throw new Error("Destination required");
      await runPowerShell(`Move-Item -LiteralPath '${safePath}' -Destination '${safeTarget}' -Force`);
      break;
    case "search": {
      if (!safeQuery) throw new Error("Search query required");
      await runPowerShell(
        `Get-ChildItem -LiteralPath '${safePath}' -Recurse -Filter "*${safeQuery}*" -ErrorAction SilentlyContinue |
         Select-Object -First 200 |
         ForEach-Object { $_.FullName }`
      );
      break;
    }
    default:
      throw new Error(`Unknown operation: ${operation}`);
  }
}

/**
 * Reads a remote file and returns its base64 content (chunked so large files
 * don't blow the socket buffer). Returns the total byte size too.
 */
export async function readFileBase64(path: string, maxChunk = 1_000_000): Promise<{
  base64: string;
  sizeBytes: number;
  chunks: string[];
}> {
  const safe = sanitizeScriptArg(path);
  const result = await runPowerShellJson<{ base64: string; sizeBytes: number }>(
    `$bytes = [System.IO.File]::ReadAllBytes('${safe}')
     [pscustomobject]@{
       base64 = [System.Convert]::ToBase64String($bytes)
       sizeBytes = $bytes.Length
     }`,
    { timeoutMs: 120_000 }
  );
  if (!result.ok || !result.data) throw new Error(result.error ?? "Failed to read file");
  const { base64, sizeBytes } = result.data;
  const chunks: string[] = [];
  for (let i = 0; i < base64.length; i += maxChunk) {
    chunks.push(base64.slice(i, i + maxChunk));
  }
  return { base64, sizeBytes, chunks };
}

/** Writes a base64-encoded file (relayed by the backend) to destDir on the agent. */
export async function writeFileFromBase64(destDir: string, fileName: string, base64: string): Promise<string> {
  const dest = join(destDir, basename(fileName));
  mkdirSync(destDir, { recursive: true });
  writeFileSync(dest, Buffer.from(base64, "base64"));
  return dest;
}

/** Writes local (agent) data to a file the user can grab — used for saving screenshots. */
export function saveToDisk(name: string, base64: string): string {
  const outPath = join(tmpdir(), "nexus-control", name);
  writeFileSync(outPath, Buffer.from(base64, "base64"));
  return outPath;
}
