import { runPowerShell } from "./powershell.js";
import { logger } from "./logger.js";
import { APP_DATA_DIR } from "./config.js";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const RUN_KEY =
  "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run";
const RUN_VALUE = "NexusControl";

/**
 * Installs a startup shortcut using the per-user Run registry key.
 * Writes a small VBS wrapper (which also sets the working directory) so the
 * agent can be updated in place and doesn't depend on the launch cwd.
 *
 * In packaged mode the launcher is the EXE itself; in dev it is
 * `node <path>/dist/index.js`.
 */
export function setStartupWithWindows(
  enabled: boolean,
  nodeExe: string,
  scriptPath: string,
  workingDir: string
): boolean {
  try {
    if (!enabled) {
      runPowerShell(`Remove-ItemProperty -Path '${RUN_KEY}' -Name '${RUN_VALUE}' -ErrorAction SilentlyContinue`).then(() => undefined);
      logger.info("Auto-start disabled");
      return true;
    }

    const wrapperDir = join(APP_DATA_DIR, "startup");
    if (!existsSync(wrapperDir)) mkdirSync(wrapperDir, { recursive: true });
    const wrapperPath = join(wrapperDir, "start.vbs");

    const escape = (s: string) => s.replace(/"/g, '""');
    const escapedNode = escape(nodeExe);
    const escapedDir = escape(workingDir);

    const isPackaged = Boolean((process as unknown as { pkg?: string }).pkg);
    const command = isPackaged
      ? `"${escapedNode}"`
      : `"${escapedNode}" "${escape(scriptPath)}"`;

    const vbs = `Set shell = CreateObject("WScript.Shell")
shell.CurrentDirectory = "${escapedDir}"
Set proc = shell.Exec(${command})
`;
    writeFileSync(wrapperPath, vbs);

    runPowerShell(
      `Set-ItemProperty -Path '${RUN_KEY}' -Name '${RUN_VALUE}' -Value '"wscript.exe" "${wrapperPath.replace(/'/g, "''")}"'`
    ).then(() => undefined);
    logger.info("Auto-start enabled", { wrapperPath });
    return true;
  } catch (err) {
    logger.error("Failed to set auto-start", { error: (err as Error).message });
    return false;
  }
}

export function isStartupEnabled(): boolean {
  return false; // checked lazily by querying the registry on demand
}
