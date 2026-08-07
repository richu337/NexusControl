// Generates the auto-update manifest (nexus-update.json) into the web app's
// public folder so a `firebase deploy` publishes it alongside the dashboard.
// The agent polls this file, compares versions, downloads the installer and
// verifies its SHA-256 before running it.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const version = JSON.parse(readFileSync(join(root, "package.json"), "utf-8")).version;
const setupPath = join(root, "release", `NexusControlAgent-${version}-setup.exe`);

if (!existsSync(setupPath)) {
  console.error(`Installer not found: ${setupPath}`);
  console.error("Run `npm run installer` first.");
  process.exit(1);
}

const sha256 = createHash("sha256").update(readFileSync(setupPath)).digest("hex");
const manifest = {
  version,
  url: `nexus/agents/NexusControlAgent-${version}-setup.exe`,
  sha256,
  notes: "Automatic update",
};

const webPublic = resolve(root, "..", "web", "public");
const outPath = join(webPublic, "nexus-update.json");
mkdirSync(webPublic, { recursive: true });
writeFileSync(outPath, JSON.stringify(manifest, null, 2) + "\n");

console.log("Update manifest written:", outPath);
console.log(JSON.stringify(manifest, null, 2));
