import type { AppCommand, ProcessInfo } from "@nexus/shared";
import { runPowerShell, runPowerShellJson } from "../powershell.js";
import { sanitizeScriptArg } from "../win32.js";

export async function listProcesses(): Promise<ProcessInfo[]> {
  const result = await runPowerShellJson<ProcessInfo[]>(
    `Get-Process | Where-Object { $_.Id -ne $PID } | ForEach-Object {
       [pscustomobject]@{
         pid = $_.Id
         name = $_.ProcessName
         windowTitle = $_.MainWindowTitle
         cpu = [math]::Round($_.CPU, 1)
         memoryMB = [math]::Round($_.WorkingSet64 / 1MB, 1)
       }
     } | Sort-Object memoryMB -Descending | Select-Object -First 300`,
    { timeoutMs: 25_000 }
  );
  return result.ok ? (result.data ?? []) : [];
}

export async function executeApp(command: AppCommand): Promise<AppCommand & { pid?: number }> {
  switch (command.action) {
    case "list":
      return command;

    case "launch": {
      const path = sanitizeScriptArg(command.path ?? "");
      if (!path) throw new Error("No application path provided");
      await runPowerShell(`Start-Process -FilePath '${path}'`);
      return command;
    }

    case "close": {
      if (!command.pid) throw new Error("No process id provided");
      await runPowerShell(`Stop-Process -Id ${command.pid}`);
      return command;
    }

    case "kill": {
      if (!command.pid) throw new Error("No process id provided");
      await runPowerShell(`Stop-Process -Id ${command.pid} -Force`);
      return command;
    }
  }
}
