export const WIN32_HELPERS = `
Add-Type -AssemblyName System.Windows.Forms

Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;

public static class NexusInput {
  [DllImport("user32.dll")]
  public static extern bool SetCursorPos(int X, int Y);

  [DllImport("user32.dll")]
  public static extern void mouse_event(uint dwFlags, uint dx, uint dy, uint dwData, UIntPtr dwExtraInfo);

  [DllImport("user32.dll")]
  public static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);

  [DllImport("user32.dll")]
  public static extern short VkKeyScan(char ch);

  public const uint MOUSEEVENTF_LEFTDOWN = 0x02;
  public const uint MOUSEEVENTF_LEFTUP = 0x04;
  public const uint MOUSEEVENTF_RIGHTDOWN = 0x08;
  public const uint MOUSEEVENTF_RIGHTUP = 0x10;
  public const uint MOUSEEVENTF_MIDDLEDOWN = 0x20;
  public const uint MOUSEEVENTF_MIDDLEUP = 0x40;
  public const uint MOUSEEVENTF_WHEEL = 0x0800;
  public const uint KEYEVENTF_KEYUP = 0x02;

  public static void MouseDown(uint button) { mouse_event(button, 0, 0, 0, UIntPtr.Zero); }
  public static void MouseUp(uint button) { mouse_event(button, 0, 0, 0, UIntPtr.Zero); }
  public static void Wheel(int delta) { mouse_event(MOUSEEVENTF_WHEEL, 0, 0, (uint)delta, UIntPtr.Zero); }
  public static void KeyDown(byte vk) { keybd_event(vk, 0, 0, UIntPtr.Zero); }
  public static void KeyUp(byte vk) { keybd_event(vk, 0, KEYEVENTF_KEYUP, UIntPtr.Zero); }
  public static int CharToVk(char ch) { return VkKeyScan(ch); }
}
"@
`;

export const VK = {
  ESC: 0x1b,
  TAB: 0x09,
  ENTER: 0x0d,
  BACKSPACE: 0x08,
  SPACE: 0x20,
  DELETE: 0x2e,
  HOME: 0x24,
  END: 0x23,
  PAGEUP: 0x21,
  PAGEDOWN: 0x22,
  UP: 0x26,
  DOWN: 0x28,
  LEFT: 0x25,
  RIGHT: 0x27,
  CONTROL: 0x11,
  MENU: 0x12,
  SHIFT: 0x10,
  LWIN: 0x5b,
  CAPSLOCK: 0x14,
  F1: 0x70,
  F2: 0x71,
  F3: 0x72,
  F4: 0x73,
  F5: 0x74,
  F6: 0x75,
  F7: 0x76,
  F8: 0x77,
  F9: 0x78,
  F10: 0x79,
  F11: 0x7a,
  F12: 0x7b,
  MEDIA_PLAY_PAUSE: 0xb3,
  MEDIA_NEXT: 0xb0,
  MEDIA_PREV: 0xb1,
  VOLUME_UP: 0xaf,
  VOLUME_DOWN: 0xae,
  VOLUME_MUTE: 0xad,
};

export function vkForNamedKey(key: string): number | null {
  const upper = key.toUpperCase();
  if (upper.length === 1) {
    const code = upper.charCodeAt(0);
    // Letters A-Z map directly to VK codes 0x41..0x5A
    if (code >= 0x41 && code <= 0x5a) return code;
    // Digits map directly to 0x30..0x39
    if (code >= 0x30 && code <= 0x39) return code;
    return null;
  }
  const named = key.toLowerCase();
  const map: Record<string, number> = {
    enter: VK.ENTER,
    return: VK.ENTER,
    backspace: VK.BACKSPACE,
    tab: VK.TAB,
    esc: VK.ESC,
    escape: VK.ESC,
    space: VK.SPACE,
    " ": VK.SPACE,
    delete: VK.DELETE,
    del: VK.DELETE,
    home: VK.HOME,
    end: VK.END,
    pageup: VK.PAGEUP,
    pagedown: VK.PAGEDOWN,
    up: VK.UP,
    arrowup: VK.UP,
    down: VK.DOWN,
    arrowdown: VK.DOWN,
    left: VK.LEFT,
    arrowleft: VK.LEFT,
    right: VK.RIGHT,
    arrowright: VK.RIGHT,
    control: VK.CONTROL,
    ctrl: VK.CONTROL,
    alt: VK.MENU,
    shift: VK.SHIFT,
    meta: VK.LWIN,
    win: VK.LWIN,
    windowssymbol: VK.LWIN,
    capslock: VK.CAPSLOCK,
    f1: VK.F1,
    f2: VK.F2,
    f3: VK.F3,
    f4: VK.F4,
    f5: VK.F5,
    f6: VK.F6,
    f7: VK.F7,
    f8: VK.F8,
    f9: VK.F9,
    f10: VK.F10,
    f11: VK.F11,
    f12: VK.F12,
  };
  return map[named] ?? null;
}

export function sanitizeScriptArg(value: string): string {
  return value.replace(/'/g, "''").replace(/\r?\n/g, " ");
}
