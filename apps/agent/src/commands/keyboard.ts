import type { KeyboardCommand, KeyModifier } from "@nexus/shared";
import { runPowerShell } from "../powershell.js";
import { WIN32_HELPERS, VK, vkForNamedKey, sanitizeScriptArg } from "../win32.js";

const MODIFIER_VK: Record<KeyModifier, number> = {
  ctrl: VK.CONTROL,
  alt: VK.MENU,
  shift: VK.SHIFT,
  meta: VK.LWIN,
  win: VK.LWIN,
};

export async function executeKeyboard(command: KeyboardCommand): Promise<void> {
  switch (command.type) {
    case "text": {
      const text = command.text ?? "";
      if (!text) return;
      const escaped = sanitizeScriptArg(text);
      // Use SendKeys which handles unicode text reasonably well on Windows.
      await runPowerShell(
        `Add-Type -AssemblyName System.Windows.Forms
         [System.Windows.Forms.SendKeys]::SendWait('${escaped}')`
      );
      break;
    }

    case "key": {
      const vk = command.keyCode ?? vkForNamedKey(command.key ?? "");
      if (vk === null) return;
      await runPowerShell(`${WIN32_HELPERS}
[NexusInput]::KeyDown(${vk}); [NexusInput]::KeyUp(${vk})`);
      break;
    }

    case "shortcut": {
      const mods = (command.modifiers ?? []).map((m) => MODIFIER_VK[m]).filter(Boolean);
      const keyVk = command.keyCode ?? vkForNamedKey(command.key ?? "");
      if (keyVk === null) return;
      const press = mods.map((vk) => `[NexusInput]::KeyDown(${vk})`).join("; ");
      const release = [...mods]
        .reverse()
        .map((vk) => `[NexusInput]::KeyUp(${vk})`)
        .join("; ");
      await runPowerShell(
        `${WIN32_HELPERS}
${press}; [NexusInput]::KeyDown(${keyVk}); [NexusInput]::KeyUp(${keyVk}); ${release}`
      );
      break;
    }
  }
}
