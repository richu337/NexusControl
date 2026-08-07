import type { QuickAction } from "@nexus/shared";
import { runPowerShell } from "../powershell.js";

/**
 * Executes system-level quick actions. Power actions fall back to "shutdown"
 * when the OS does not support them, and use /t 0 to avoid confirmation dialogs.
 */
export async function executeQuickAction(action: QuickAction): Promise<void> {
  switch (action) {
    case "shutdown":
      await runPowerShell("shutdown /s /t 0 /f");
      break;
    case "restart":
      await runPowerShell("shutdown /r /t 0 /f");
      break;
    case "sleep":
      await runPowerShell("rundll32.exe powrprof.dll,SetSuspendState 0,1,0");
      break;
    case "hibernate":
      await runPowerShell("shutdown /h /f");
      break;
    case "lock":
      await runPowerShell("rundll32.exe user32.dll,LockWorkStation");
      break;
    case "logout":
      await runPowerShell("shutdown /l /f");
      break;
  }
}
