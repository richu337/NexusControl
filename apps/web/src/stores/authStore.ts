import { create } from "zustand";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { getAuthInstance, googleProvider } from "../lib/firebase";
import { api } from "../lib/api";
import { initSocket } from "../lib/socket";

interface UserProfile {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}

interface Settings {
  theme: "dark" | "light";
  notifications: boolean;
  autoConnect: boolean;
  startupWithWindows: boolean;
  language: string;
  sessionTimeoutMinutes: number;
}

interface AuthState {
  user: UserProfile | null;
  firebaseUser: User | null;
  settings: Settings | null;
  loading: boolean;
  initialized: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, displayName: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateSettings: (patch: Partial<Settings>) => Promise<void>;
  hydrate: () => void;
}

const DEFAULT_SETTINGS: Settings = {
  theme: "dark",
  notifications: true,
  autoConnect: false,
  startupWithWindows: false,
  language: "en",
  sessionTimeoutMinutes: 30,
};

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  firebaseUser: null,
  settings: null,
  loading: true,
  initialized: false,

  hydrate: () => {
    if (get().initialized) return;
    set({ initialized: true });
    onAuthStateChanged(getAuthInstance(), async (firebaseUser) => {
      if (firebaseUser) {
        const user: UserProfile = {
          uid: firebaseUser.uid,
          email: firebaseUser.email,
          displayName: firebaseUser.displayName,
          photoURL: firebaseUser.photoURL,
        };
        set({ user, firebaseUser, loading: false });
        initSocket();
        void get().refreshProfile();
      } else {
        set({ user: null, firebaseUser: null, settings: null, loading: false });
      }
    });
  },

  refreshProfile: async () => {
    try {
      const data = (await api.get<{
        settings?: Partial<Settings>;
        profile?: UserProfile;
      }>("/auth/me")) as { settings?: Partial<Settings> };
      if (data.settings) {
        set({ settings: { ...DEFAULT_SETTINGS, ...data.settings } });
      }
    } catch {
      // profile not yet created; keep defaults
    }
  },

  signIn: async (email, password) => {
    await signInWithEmailAndPassword(getAuthInstance(), email, password);
  },

  signUp: async (email, password, displayName) => {
    const cred = await createUserWithEmailAndPassword(getAuthInstance(), email, password);
    if (cred.user) {
      await updateProfile(cred.user, { displayName });
    }
    await api.post("/auth/register", { email, password, displayName }).catch(() => undefined);
  },

  signInWithGoogle: async () => {
    await signInWithPopup(getAuthInstance(), googleProvider);
  },

  logout: async () => {
    await signOut(getAuthInstance());
    set({ user: null, firebaseUser: null, settings: null });
  },

  updateSettings: async (patch) => {
    set({ settings: { ...get().settings, ...patch } as Settings });
    try {
      const data = await api.patch<{ settings: Settings }>("/auth/settings", patch);
      set({ settings: data.settings });
    } catch {
      // optimistic update stays applied locally
    }
  },
}));
