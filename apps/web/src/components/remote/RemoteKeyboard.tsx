import { useState } from "react";
import { Keyboard } from "lucide-react";
import { useCommands } from "../../hooks/useCommands";
import { KEYBOARD_SHORTCUTS } from "@nexus/shared";
import { Button } from "../ui/Button";

interface RemoteKeyboardProps {
  deviceId: string;
}

const modifierButtons: Array<{ key: string; label: string; vk: string }> = [
  { key: "ctrl", label: "Ctrl", vk: "ctrl" },
  { key: "alt", label: "Alt", vk: "alt" },
  { key: "shift", label: "Shift", vk: "shift" },
  { key: "win", label: "Win", vk: "win" },
];

export function RemoteKeyboard({ deviceId }: RemoteKeyboardProps) {
  const { dispatch } = useCommands(deviceId);
  const [text, setText] = useState("");
  const [activeMods, setActiveMods] = useState<string[]>([]);

  const sendText = async () => {
    if (!text.trim()) return;
    await dispatch({ kind: "keyboard", command: { type: "text", text } }).catch(() => undefined);
    setText("");
  };

  const pressKey = (key: string) => {
    void dispatch({
      kind: "keyboard",
      command: { type: "key", key, modifiers: activeMods as never[] },
    }).catch(() => undefined);
  };

  const toggleMod = (mod: string) => {
    setActiveMods((prev) => (prev.includes(mod) ? prev.filter((m) => m !== mod) : [...prev, mod]));
  };

  const runShortcut = (keys: string[]) => {
    void dispatch({
      kind: "keyboard",
      command: { type: "shortcut", key: keys[keys.length - 1], modifiers: keys.slice(0, -1) as never[] },
    }).catch(() => undefined);
  };

  const row1 = ["esc", "f1", "f2", "f3", "f4", "f5", "f6", "f7", "f8", "f9", "f10", "f11", "f12"];
  const row2 = ["`", "1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "-", "=", "backspace"];
  const row3 = ["tab", "q", "w", "e", "r", "t", "y", "u", "i", "o", "p", "[", "]", "\\"];
  const row4 = ["capslock", "a", "s", "d", "f", "g", "h", "j", "k", "l", ";", "'", "enter"];
  const row5 = ["shift", "z", "x", "c", "v", "b", "n", "m", ",", ".", "/", "shift"];
  const row6 = ["ctrl", "alt", "win", " ", "alt", "ctrl"];

  const keyWidth = (label: string) => {
    if (label === " ") return "flex-[4]";
    if (["backspace", "tab", "capslock", "enter", "shift"].includes(label)) return "flex-[1.6]";
    return "flex-1";
  };

  const keyStyle = (label: string) => {
    if (label === " ") return "bg-white/5";
    if (["backspace", "enter", "tab", "capslock", "shift"].includes(label)) return "bg-white/6";
    return "bg-white/5";
  };

  return (
    <div className="space-y-5">
      <div>
        <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-white">Keyboard</h3>
        <p className="text-xs text-zinc-500">Type text or press virtual keys on the remote machine</p>
      </div>

      {/* Type text */}
      <div className="flex gap-2">
        <input
          className="input-nexus"
          placeholder="Type text to send…"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") void sendText();
          }}
        />
        <Button onClick={() => void sendText()} disabled={!text.trim()}>
          Send
        </Button>
      </div>

      {/* Modifiers */}
      <div className="flex flex-wrap items-center gap-2">
        {modifierButtons.map((mod) => (
          <button
            key={mod.key}
            onClick={() => toggleMod(mod.key)}
            className={`rounded-lg border px-4 py-1.5 text-xs font-semibold transition-all ${
              activeMods.includes(mod.key)
                ? "border-primary/60 bg-primary/15 text-primary"
                : "border-white/10 bg-white/4 text-zinc-300 hover:border-white/25"
            }`}
          >
            {mod.label}
          </button>
        ))}
        {activeMods.length > 0 && (
          <span className="text-xs text-zinc-500">
            held: {activeMods.join(" + ")} · tap a key to press it together
          </span>
        )}
      </div>

      {/* Keyboard rows */}
      <div className="space-y-1.5">
        {[row1, row2, row3, row4, row5, row6].map((row, i) => (
          <div key={i} className="flex gap-1.5">
            {row.map((key) => (
              <button
                key={`${i}-${key}`}
                onClick={() => pressKey(key)}
                className={`${keyWidth(key)} ${keyStyle(key)} rounded-lg py-2.5 text-[11px] font-medium text-zinc-200 transition-all hover:border-primary/50 hover:bg-primary/10 hover:text-primary`}
                style={{ border: "1px solid rgba(255,255,255,0.08)", minWidth: key === " " ? 48 : 0 }}
              >
                {key.length === 1 ? key.toUpperCase() : key === " " ? "Space" : key}
              </button>
            ))}
          </div>
        ))}
      </div>

      {/* Shortcuts */}
      <div>
        <h4 className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
          <Keyboard size={13} /> Shortcuts
        </h4>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {KEYBOARD_SHORTCUTS.map((s) => (
            <button
              key={s.id}
              onClick={() => runShortcut(s.keys)}
              className="glass-strong rounded-xl px-3 py-2.5 text-left text-xs transition-all hover:border-primary/40 hover:bg-primary/8"
            >
              <div className="font-medium text-white">{s.label}</div>
              <div className="mt-0.5 font-mono text-[10px] uppercase text-primary">
                {s.keys.join(" + ")}
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
