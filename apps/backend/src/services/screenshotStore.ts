import { mkdirSync, readFileSync, writeFileSync, unlinkSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";

const SCREENSHOT_DIR = resolve(process.cwd(), "data", "screenshots");

export function ensureScreenshotDir(): void {
  mkdirSync(SCREENSHOT_DIR, { recursive: true });
}

function screenshotPath(fileId: string): string {
  return join(SCREENSHOT_DIR, `${fileId}.jpg`);
}

export function saveScreenshot(fileId: string, base64: string): void {
  ensureScreenshotDir();
  writeFileSync(screenshotPath(fileId), Buffer.from(base64, "base64"));
}

export function readScreenshotBase64(fileId: string): string {
  const file = screenshotPath(fileId);
  if (!existsSync(file)) throw new Error("Screenshot file not found");
  return readFileSync(file, "base64");
}

export function deleteScreenshot(fileId: string): void {
  const file = screenshotPath(fileId);
  if (existsSync(file)) unlinkSync(file);
}
