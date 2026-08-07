import { lazy, Suspense, useEffect } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { useAuthStore } from "./stores/authStore";
import { attachLiveDeviceUpdates } from "./stores/deviceStore";
import { initMessaging } from "./lib/messaging";
import { Shell } from "./components/layout/Shell";
import { Splash } from "./pages/Splash";

const Login = lazy(() => import("./pages/Login").then((m) => ({ default: m.Login })));
const Dashboard = lazy(() => import("./pages/Dashboard").then((m) => ({ default: m.Dashboard })));
const RemoteControl = lazy(() =>
  import("./pages/RemoteControl").then((m) => ({ default: m.RemoteControl }))
);
const FileManager = lazy(() => import("./pages/FileManager").then((m) => ({ default: m.FileManager })));
const Screenshots = lazy(() => import("./pages/Screenshots").then((m) => ({ default: m.Screenshots })));
const Activity = lazy(() => import("./pages/Activity").then((m) => ({ default: m.Activity })));
const Settings = lazy(() => import("./pages/Settings").then((m) => ({ default: m.Settings })));
const PairDevice = lazy(() => import("./pages/PairDevice").then((m) => ({ default: m.PairDevice })));

function Protected() {
  const user = useAuthStore((s) => s.user);
  const loading = useAuthStore((s) => s.loading);

  useEffect(() => {
    return attachLiveDeviceUpdates();
  }, []);

  if (loading) return <Splash />;
  if (!user) return <Navigate to="/login" replace />;
  return <Shell />;
}

export default function App() {
  useAuthStore((s) => s.hydrate)();

  const user = useAuthStore((s) => s.user);

  useEffect(() => {
    if (!user) return;
    void initMessaging();
  }, [user]);

  return (
    <Suspense fallback={<Splash />}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route element={<Protected />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/remote" element={<RemoteControl />} />
          <Route path="/files" element={<FileManager />} />
          <Route path="/screenshots" element={<Screenshots />} />
          <Route path="/activity" element={<Activity />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/pair" element={<PairDevice />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
