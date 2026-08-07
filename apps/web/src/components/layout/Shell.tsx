import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { AnimatePresence } from "framer-motion";
import {
  Activity,
  Camera,
  LayoutDashboard,
  MonitorSmartphone,
  Settings,
  FolderOpen,
  LogOut,
  Plus,
  Zap,
} from "lucide-react";
import { useAuthStore } from "../../stores/authStore";
import { Topbar } from "./Topbar";
const NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/remote", label: "Remote", icon: MonitorSmartphone },
  { to: "/files", label: "Files", icon: FolderOpen },
  { to: "/screenshots", label: "Screenshots", icon: Camera },
  { to: "/activity", label: "Activity", icon: Activity },
  { to: "/settings", label: "Settings", icon: Settings },
];

export function Shell() {
  const logout = useAuthStore((s) => s.logout);
  const navigate = useNavigate();

  return (
    <div className="flex h-full min-h-screen">
      <div className="nexus-bg" aria-hidden />

      {/* Sidebar */}
      <aside className="sticky top-0 z-30 hidden h-screen w-[232px] shrink-0 flex-col border-r border-white/8 bg-black/30 backdrop-blur-xl md:flex">
        <div className="flex h-16 items-center gap-3 px-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-secondary shadow-glow">
            <Zap size={18} className="text-black" />
          </div>
          <div>
            <div className="font-display text-base font-bold tracking-wide text-white">
              NEXUS<span className="text-primary"> CONTROL</span>
            </div>
            <div className="text-[10px] uppercase tracking-[0.2em] text-zinc-500">Remote Desktop</div>
          </div>
        </div>

        <nav className="mt-4 flex-1 space-y-1 px-3">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 ${
                  isActive
                    ? "bg-primary/12 text-primary shadow-[inset_0_0_0_1px_rgba(0,212,255,0.25)]"
                    : "text-zinc-400 hover:bg-white/5 hover:text-white"
                }`
              }
            >
              <item.icon size={18} className="shrink-0" />
              <span>{item.label}</span>
              <span className="ml-auto h-1 w-1 rounded-full bg-primary opacity-0 transition-opacity group-hover:opacity-40" />
            </NavLink>
          ))}
        </nav>

        <div className="space-y-1 border-t border-white/8 p-3">
          <NavLink
            to="/pair"
            className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-zinc-400 transition-all hover:bg-white/5 hover:text-white"
          >
            <Plus size={18} />
            <span>Add Device</span>
          </NavLink>
          <button
            onClick={async () => {
              await logout();
              navigate("/login");
            }}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-zinc-400 transition-all hover:bg-danger/10 hover:text-danger"
          >
            <LogOut size={18} />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Main column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        <main className="flex-1 px-4 pb-28 pt-6 md:px-8">
          <AnimatePresence mode="wait">
            <Outlet />
          </AnimatePresence>
        </main>
      </div>

      {/* Mobile floating nav */}
      <nav className="fixed inset-x-4 bottom-4 z-40 md:hidden">
        <div className="glass-strong flex items-center justify-around rounded-2xl px-2 py-2 shadow-card">
          {NAV.slice(0, 5).map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 rounded-xl px-3 py-1.5 text-[10px] font-medium transition-colors ${
                  isActive ? "text-primary" : "text-zinc-500"
                }`
              }
            >
              <item.icon size={18} />
              {item.label}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
