// Compiles the Inno Setup installer for the packaged agent.
// Requires Inno Setup 6: install via `winget install JRSoftware.InnoSetup`
// or set INNO_SETUP_PATH to the full path of ISCC.exe.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const candidates = [
  process.env.INNO_SETUP_PATH,
  "C:\\Program Files (x86)\\Inno Setup 6\\ISCC.exe",
  "C:\\Program Files\\Inno Setup 6\\ISCC.exe",
].filter(Boolean);

const iscc = candidates.find((p) => p && existsSync(p));
if (!iscc) {
  console.error(
    "ISCC.exe not found. Install Inno Setup 6 (`winget install JRSoftware.InnoSetup`) " +
      "or set INNO_SETUP_PATH."
  );
  process.exit(1);
}

const version = JSON.parse(
  (await import("node:fs").then((m) => m.readFileSync(join(root, "package.json"), "utf-8")))
).version;

if (!existsSync(join(root, "release", "NexusControlAgent.exe"))) {
  console.error("release/NexusControlAgent.exe not found — run `npm run build:exe` first.");
  process.exit(1);
}

console.log("Compiling installer with", iscc);
execFileSync(
  iscc,
  ["/Qp", `/DMyAppVersion=${version}`, join(root, "installer", "installer.iss")],
  { cwd: root, stdio: "inherit" }
);
