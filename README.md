# Nexus Control

A modern, production-ready remote desktop control platform. Securely control your Windows PC from the web or Android.

```
Nexus Control
├── apps
│   ├── web        # React + Vite + TS + Tailwind dashboard (also the Capacitor Android app)
│   ├── backend    # Node.js + Express + Socket.IO + JWT + Firebase Admin
│   └── agent      # Windows desktop agent (system tray, PowerShell input engine)
├── packages
│   └── shared     # Shared TypeScript types & constants (source of truth)
└── firebase       # Firestore + Storage security rules
```

## Architecture

```
┌─────────────────────┐      HTTPS / Socket.IO       ┌──────────────────────┐
│  Web Dashboard       │◄────────────────────────────►│  Node.js Backend      │
│  (React + Vite)      │        /api + events         │  (Express + Socket.IO)│
└─────────────────────┘                               │  Firebase Admin SDK   │
           │  (same codebase via Capacitor)           └──────────┬───────────┘
┌─────────────────────┐                                        │  Socket.IO
│  Android App         │                                        ▼
│  (Capacitor)         │                               ┌──────────────────────┐
└─────────────────────┘                               │  Windows Agent         │
                                                      │  (tray + PowerShell)   │
                                                      └──────────────────────┘
                          ┌──────────────────────────────────────────────────┐
                          │          Firebase (Auth, Firestore, FCM, Storage)│
                          └──────────────────────────────────────────────────┘
```

- **Web / Android clients** authenticate with **Firebase Auth** (email/password or Google) and talk to the backend over REST + Socket.IO.
- **Windows agents** announce themselves to the backend with a device ID + secret. Users pair them with a 6-digit code or QR scan; the backend verifies secrets, persists devices in **Firestore**, and pushes commands over Socket.IO.
- Commands, system stats, screenshots, file transfers and activity all flow through the backend, which also sends **Firebase Cloud Messaging** push notifications.

## Prerequisites

- Node.js **≥ 20** (built against 25.x)
- A **Firebase project** (Authentication, Firestore, Cloud Storage, Cloud Messaging, App Check)
- Windows **PowerShell 5.1+** for the agent

## Getting started

```bash
npm install
npm run build --workspace=@nexus/shared   # build shared types first
```

### 1. Configure environment

Backend — `apps/backend/.env`, see `apps/backend/.env.example`:

```
PORT=8787
JWT_SECRET=<random>
AGENT_AUTH_SECRET=<random>
FIREBASE_PROJECT_ID=your-project-id
# + VITE_FIREBASE_* config (shared with the dashboard)
```

Place your Firebase Admin **service account** JSON at `apps/backend/serviceAccountKey.json`
(or set `GOOGLE_APPLICATION_CREDENTIALS`).

Web — `apps/web/.env`, see `apps/web/.env.example` with the Firebase **web** SDK config.

### 2. Run the backend & dashboard

```bash
npm run dev:backend
npm run dev:web
```

Open http://localhost:5173

### 3. Run the Windows agent

```bash
npm run dev:agent
```

On first run the agent creates a device config in `%APPDATA%\NexusControl\config.json`,
spawns a **system tray icon** (PowerShell WPF), and starts reporting status. Pair it from
the dashboard → **Add Device** using the 6-digit code shown in the tray. Auto-start with
Windows is installed automatically.

## Deploy Firebase rules

```bash
npx firebase login
npx firebase use nexuscontrol-5ecbe
npx firebase deploy --only firestore:rules
```

## Android app (Capacitor)

```bash
cd apps/web
npx cap add android
npm run build
npx cap sync android
npx cap open android
```

The same web codebase is packaged for Android via Capacitor.

## Production deployment

The whole system runs with zero `npm run dev` — everything below is built
once and then runs itself.

### 1. Backend (Render / Railway / Fly.io)

The backend has **no localhost assumptions** — every setting comes from env
vars (`apps/backend/src/config/env.ts`). The repo ships a ready-to-use
Render blueprint (`render.yaml`), a `Dockerfile`, and a `Procfile`.

Render:

1. Go to <https://dashboard.render.com/blueprints/new> and point it at the repo.
2. After first deploy, open **Environment** and paste the Firebase service
   account (base64) into `FIREBASE_SERVICE_ACCOUNT_B64`:
   ```powershell
   [Convert]::ToBase64String([IO.File]::ReadAllBytes("$env:USERPROFILE\.nexus\serviceAccountKey.json"))
   ```
3. `JWT_SECRET`, `AGENT_AUTH_SECRET` and `PORT` are auto-configured. `CORS_ORIGINS`
   already allows the Firebase Hosting dashboard and the Android webview.
4. Optional: upgrade from the free plan to "always-on" to avoid cold starts.

The `/health` endpoint is the Render health check.

### 2. Web dashboard (Firebase Hosting)

```bash
cp apps/web/.env.production.example apps/web/.env.production   # set your real backend URL
npm run build:web:prod
npm run deploy:hosting
```

### 3. Android app (release APK)

```bash
cp apps/web/.env.production.example apps/web/.env.production   # set your real backend URL
npm run android:apk:prod
# APK: apps/web/android/app/build/outputs/apk/debug/app-debug.apk
```

### 4. Windows agent (installer + auto-update)

```bash
cp apps/agent/.env.production.example apps/agent/.env.production  # set your real backend URL
npm run agent:release
# Installer: apps/agent/release/NexusControlAgent-<version>-setup.exe
# Manifest:  apps/web/public/nexus-update.json  (deploy this with the dashboard)
```

On first launch the agent enables **start-with-Windows**, saves a **DPAPI-encrypted
device secret**, and connects to the backend automatically. It reconnects with
exponential backoff after reboots and internet drops, runs a **single instance**
(a second launch exits), and polls the manifest to auto-update itself.
Deploy the manifest + installer to any static host (the dashboard's `public/`
works) and future releases update silently.

## Key features

- **Dashboard** – glassmorphism UI, device cards with live CPU / RAM / disk / battery / network, quick actions (shutdown, restart, sleep, hibernate, lock, log out)
- **Remote Mouse** – virtual touchpad, sensitivity, drag, scroll, left/right/double click
- **Remote Keyboard** – text input, modifier keys, Win-key, common shortcuts
- **Media** – play/pause/next/previous/volume/mute via media key events
- **File Manager** – browse drives/folders, upload (via Firebase Storage), download, rename, delete, copy/move, create folders, search
- **Applications** – list running processes, launch, close, kill
- **Browser** – open URLs / default browser
- **Clipboard** – read/send/sync clipboard
- **Screenshots** – capture remotely, save locally or to Firebase Storage
- **Live Screen** – low-latency streaming with adjustable quality/FPS + fullscreen + mid-stream screenshot
- **Push notifications** (FCM), **activity history** with filters/search, **settings**, **QR/code pairing**, multiple computers, Wake-on-LAN, device nicknames/groups
- **Security** – Firebase Auth + JWT verification, device secret verification, rate limiting, permission confirmation, App Check

## Security notes

- Never commit real secrets. Use `*.env` (gitignored). The Firebase service account lives **outside** the repo at `~/.nexus/serviceAccountKey.json`; `apps/backend/.env` points to it.
- `JWT_SECRET` and `AGENT_AUTH_SECRET` must be strong, unique random strings in production.
- The agent's device secret is stored hashed in Firestore; the dashboard never receives it.
- Use HTTPS (reverse proxy like nginx/Caddy) in production, and enable Firebase **App Check** for Firestore/Storage and the FCM send API.

## Roadmap

Voice commands, remote terminal, AI assistance, screen recording, and cross-platform desktop agents are easy to layer on — the command/event model in `apps/agent/src/executor.ts` and `packages/shared` is fully extensible.