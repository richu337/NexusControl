// Packages the compiled agent into a single self-contained EXE using pkg,
// then copies the PowerShell tray resources next to the binary so the agent
// can spawn them at runtime.
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const releaseDir = join(root, "release");

if (!existsSync(join(root, "dist", "index.js"))) {
  console.error("dist/ not found — run `npm run build` first.");
  process.exit(1);
}

mkdirSync(releaseDir, { recursive: true });
rmSync(join(releaseDir, "resources"), { recursive: true, force: true });

console.log("Packaging agent with pkg...");
execFileSync(
  "pkg",
  [
    ".",
    "--targets",
    "node20-win-x64",
    "--output",
    join(releaseDir, "NexusControlAgent.exe"),
  ],
  { cwd: root, stdio: "inherit" }
);

cpSync(join(root, "resources"), join(releaseDir, "resources"), { recursive: true });
console.log("Packaged EXE + resources ->", releaseDir);
