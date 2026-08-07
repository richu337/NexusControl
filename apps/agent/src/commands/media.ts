import type { MediaCommand } from "@nexus/shared";
import { runPowerShell } from "../powershell.js";
import { WIN32_HELPERS, VK } from "../win32.js";

const MEDIA_VK: Record<MediaCommand["action"], number> = {
  playpause: VK.MEDIA_PLAY_PAUSE,
  next: VK.MEDIA_NEXT,
  previous: VK.MEDIA_PREV,
  volume_up: VK.VOLUME_UP,
  volume_down: VK.VOLUME_DOWN,
  mute: VK.VOLUME_MUTE,
};

export async function executeMedia(command: MediaCommand): Promise<void> {
  const vk = MEDIA_VK[command.action];
  await runPowerShell(
    `${WIN32_HELPERS}
[NexusInput]::KeyDown(${vk}); [NexusInput]::KeyUp(${vk})`
  );
}
