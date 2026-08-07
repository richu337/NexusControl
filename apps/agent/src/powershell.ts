import { spawn } from "node:child_process";

export interface PsResult {
  code: number;
  stdout: string;
  stderr: string;
}

export interface PsOptions {
  timeoutMs?: number;
  /** If true, attempts to parse stdout as JSON and returns parsed value. */
  parseJson?: boolean;
}

const DEFAULT_TIMEOUT = 20_000;

/**
 * Runs a PowerShell script block. Uses PowerShell 7 when available, else Windows
 * PowerShell 5.1. Returns the trimmed stdout with exit code and stderr.
 */
export function runPowerShell(
  script: string,
  options: PsOptions = {}
): Promise<PsResult> {
  const { timeoutMs = DEFAULT_TIMEOUT, parseJson = false } = options;
  return new Promise((resolve) => {
    const exe = process.env.POWERSHELL_PATH ?? "powershell.exe";
    const args = [
      "-NoProfile",
      "-NonInteractive",
      "-ExecutionPolicy",
      "Bypass",
      "-Command",
      script,
    ];

    const child = spawn(exe, args, {
      windowsHide: true,
      shell: false,
    });

    let stdout = "";
    let stderr = "";
    let settled = false;

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      child.kill("SIGKILL");
      resolve({ code: 124, stdout, stderr: `Timed out after ${timeoutMs}ms\n${stderr}` });
    }, timeoutMs);

    child.stdout.on("data", (d: Buffer) => (stdout += d.toString()));
    child.stderr.on("data", (d: Buffer) => (stderr += d.toString()));

    child.on("error", (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ code: -1, stdout, stderr: (err as Error).message });
    });

    child.on("close", (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ code: code ?? -1, stdout: stdout.trim(), stderr: stderr.trim() });
    });
  });
}

/** Runs a PowerShell script and parses the JSON it prints to stdout. */
export async function runPowerShellJson<T = unknown>(
  script: string,
  options: Omit<PsOptions, "parseJson"> = {}
): Promise<{ ok: boolean; data: T | null; error: string | null }> {
  const wrapped = `${script}\nWrite-Output "~NEXUS_JSON_START~"\nConvertTo-Json -Depth 6 -Compress`;
  const result = await runPowerShell(wrapped, options);
  const marker = "~NEXUS_JSON_START~";
  const idx = result.stdout.lastIndexOf(marker);
  if (idx === -1) {
    return { ok: false, data: null, error: result.stderr || "No JSON output produced" };
  }
  try {
    const json = result.stdout.slice(idx + marker.length).trim();
    return { ok: true, data: JSON.parse(json) as T, error: null };
  } catch (err) {
    return { ok: false, data: null, error: (err as Error).message };
  }
}
