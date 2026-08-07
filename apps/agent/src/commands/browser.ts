import type { BrowserCommand } from "@nexus/shared";
import { runPowerShell } from "../powershell.js";
import { sanitizeScriptArg } from "../win32.js";

export async function executeBrowser(command: BrowserCommand): Promise<void> {
  switch (command.action) {
    case "open_url": {
      const url = sanitizeScriptArg(command.url ?? "https://www.google.com");
      const safeUrl = /^https?:\/\//i.test(url) ? url : `https://${url}`;
      await runPowerShell(`Start-Process '${safeUrl}'`);
      break;
    }
    case "open_browser":
      await runPowerShell(`Start-Process 'https://www.google.com'`);
      break;
  }
}
