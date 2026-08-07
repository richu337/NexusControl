import { existsSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { APP_DATA_DIR } from "./config.js";
import { logger } from "./logger.js";

const LOCK_PATH = join(APP_DATA_DIR, "agent.lock");

function isProcessAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

/**
 * Ensures only one agent process runs at a time. A stale lock left behind by a
 * crash is reclaimed as soon as its PID is no longer alive, so an update or a
 * double-click can never spawn two agents with two sockets.
 */
export function acquireSingleInstance(): boolean {
  if (existsSync(LOCK_PATH)) {
    try {
      const pid = Number(readFileSync(LOCK_PATH, "utf-8"));
      if (pid > 0 && isProcessAlive(pid)) {
        logger.warn("Another agent instance is already running, exiting", { pid });
        return false;
      }
    } catch {
      // unreadable lock -> treat as stale
    }
  }
  try {
    writeFileSync(LOCK_PATH, String(process.pid), { flag: "wx" });
    return true;
  } catch (err) {
    logger.error("Failed to acquire single-instance lock", { error: (err as Error).message });
    return false;
  }
}

export function releaseSingleInstance(): void {
  try {
    const pid = Number(readFileSync(LOCK_PATH, "utf-8"));
    if (pid === process.pid) unlinkSync(LOCK_PATH);
  } catch {
    // lock already gone
  }
}
