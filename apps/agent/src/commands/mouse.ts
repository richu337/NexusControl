import type { MouseCommand } from "@nexus/shared";
import { runPowerShell, runPowerShellJson } from "../powershell.js";
import { WIN32_HELPERS } from "../win32.js";

interface ScreenInfo {
  width: number;
  height: number;
  x: number;
  y: number;
}

async function getPrimaryScreen(): Promise<ScreenInfo> {
  const result = await runPowerShellJson<ScreenInfo>(
    `Add-Type -AssemblyName System.Windows.Forms
     $bounds = [System.Windows.Forms.SystemInformation]::VirtualScreen
     [pscustomobject]@{ width = $bounds.Width; height = $bounds.Height; x = $bounds.X; y = $bounds.Y }`
  );
  if (result.ok && result.data) return result.data;
  return { width: 1920, height: 1080, x: 0, y: 0 };
}

export async function executeMouse(command: MouseCommand): Promise<void> {
  const screen = await getPrimaryScreen();

  switch (command.type) {
    case "move": {
      let x = command.x;
      let y = command.y;
      // Normalize relative coordinates (0..1 of the desktop) to pixels.
      if (command.screenWidth && command.screenHeight) {
        x = Math.round((x / command.screenWidth) * screen.width) + screen.x;
        y = Math.round((y / command.screenHeight) * screen.height) + screen.y;
      } else if (command.sensitivity && command.sensitivity !== 1) {
        const pos = await runPowerShellJson<{ x: number; y: number }>(
          `Add-Type -AssemblyName System.Windows.Forms
           $p = [System.Windows.Forms.Cursor]::Position
           [pscustomobject]@{ x = $p.X; y = $p.Y }`
        );
        if (pos.data) {
          x = pos.data.x + Math.round((x * command.sensitivity) / 1);
          y = pos.data.y + Math.round((y * command.sensitivity) / 1);
        }
      }
      await runPowerShell(
        `${WIN32_HELPERS}\n[NexusInput]::SetCursorPos(${x}, ${y})`
      );
      break;
    }

    case "click": {
      if (command.x !== undefined && command.y !== undefined) {
        const x = Math.round(command.x) + screen.x;
        const y = Math.round(command.y) + screen.y;
        await runPowerShell(`${WIN32_HELPERS}\n[NexusInput]::SetCursorPos(${x}, ${y})`);
      }
      const down = command.button === "left" ? "MOUSEEVENTF_LEFTDOWN" : command.button === "right" ? "MOUSEEVENTF_RIGHTDOWN" : "MOUSEEVENTF_MIDDLEDOWN";
      const up = command.button === "left" ? "MOUSEEVENTF_LEFTUP" : command.button === "right" ? "MOUSEEVENTF_RIGHTUP" : "MOUSEEVENTF_MIDDLEUP";
      const count = command.action === "double" ? 2 : 1;
      let script = WIN32_HELPERS;
      for (let i = 0; i < count; i++) {
        script += `\n[NexusInput]::MouseDown([NexusInput]::${down}); [NexusInput]::MouseUp([NexusInput]::${up})`;
      }
      if (command.action === "down") {
        script = `${WIN32_HELPERS}\n[NexusInput]::MouseDown([NexusInput]::${down})`;
      } else if (command.action === "up") {
        script = `${WIN32_HELPERS}\n[NexusInput]::MouseUp([NexusInput]::${up})`;
      }
      await runPowerShell(script);
      break;
    }

    case "scroll": {
      const delta = Math.max(-1200, Math.min(1200, Math.round(command.dy * 120)));
      await runPowerShell(`${WIN32_HELPERS}\n[NexusInput]::Wheel(${delta})`);
      break;
    }

    case "drag": {
      const fx = Math.round(command.from.x) + screen.x;
      const fy = Math.round(command.from.y) + screen.y;
      const tx = Math.round(command.to.x) + screen.x;
      const ty = Math.round(command.to.y) + screen.y;
      const script = `${WIN32_HELPERS}
[NexusInput]::SetCursorPos(${fx}, ${fy})
[NexusInput]::MouseDown([NexusInput]::MOUSEEVENTF_LEFTDOWN)
Start-Sleep -Milliseconds 30
[NexusInput]::SetCursorPos(${tx}, ${ty})
Start-Sleep -Milliseconds 30
[NexusInput]::MouseUp([NexusInput]::MOUSEEVENTF_LEFTUP)`;
      await runPowerShell(script);
      break;
    }
  }
}
