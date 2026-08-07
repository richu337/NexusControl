import { Preferences } from "@capacitor/preferences";
import type { Persistence } from "firebase/auth";

const NAMESPACE = "nexus-auth";

function keyFor(key: string): string {
  return `${NAMESPACE}.${key}`;
}

const impl = {
  type: "LOCAL" as const,
  _isAvailable: async () => true,
  _set: async (key: string, value: string) => {
    await Preferences.set({ key: keyFor(key), value });
  },
  _get: async (key: string) => {
    const { value } = await Preferences.get({ key: keyFor(key) });
    return value ?? null;
  },
  _remove: async (key: string) => {
    await Preferences.remove({ key: keyFor(key) });
  },
  _addListener: () => {},
  _removeListener: () => {},
};

/**
 * Firebase Auth persistence backed by the Capacitor Preferences plugin so the
 * login session survives app restarts on Android (native storage, not the
 * WebView's ephemeral localStorage).
 *
 * The public `Persistence` type only carries a `type` marker, but the SDK uses
 * the `_`-prefixed methods at runtime, so the implementation is cast to it.
 */
export const capacitorPersistence: Persistence = impl as unknown as Persistence;
