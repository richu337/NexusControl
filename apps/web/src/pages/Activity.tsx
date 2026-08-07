import { useEffect, useState } from "react";
import { Activity as ActivityIcon, Search } from "lucide-react";
import { motion } from "framer-motion";
import { api } from "../lib/api";
import { useToast } from "../hooks/useToast";
import { EmptyState } from "../components/ui/EmptyState";
import { RowSkeleton } from "../components/ui/Skeleton";
import { Badge } from "../components/ui/Badge";
import type { ActivityCategory, ActivityEntry } from "@nexus/shared";

const CATEGORIES: Array<{ id: ActivityCategory | "all"; label: string }> = [
  { id: "all", label: "All" },
  { id: "system", label: "System" },
  { id: "control", label: "Control" },
  { id: "files", label: "Files" },
  { id: "screen", label: "Screen" },
  { id: "clipboard", label: "Clipboard" },
  { id: "auth", label: "Auth" },
  { id: "pairing", label: "Pairing" },
  { id: "settings", label: "Settings" },
];

const severityTone = {
  info: "neutral" as const,
  success: "success" as const,
  warning: "warning" as const,
  danger: "danger" as const,
};

export function Activity() {
  const [items, setItems] = useState<ActivityEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState<ActivityCategory | "all">("all");
  const [search, setSearch] = useState("");
  const toast = useToast();

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category]);

  const load = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (category !== "all") params.set("category", category);
      if (search.trim()) params.set("search", search.trim());
      const data = await api.get<{ items: ActivityEntry[] }>(`/activity?${params.toString()}`);
      setItems(data.items);
    } catch (err) {
      toast.error("Could not load activity", (err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-white">Activity History</h1>
          <p className="text-sm text-zinc-400">Every action performed on your devices, searchable</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500" />
          <input
            className="input-nexus !pl-9"
            placeholder="Search actions…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && void load()}
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setCategory(cat.id)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-all ${
                category === cat.id
                  ? "border-primary/40 bg-primary/12 text-primary"
                  : "border-white/8 bg-white/3 text-zinc-400 hover:text-white"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      <div className="glass overflow-hidden rounded-2xl">
        {loading ? (
          <div className="p-5">
            <RowSkeleton lines={7} />
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={ActivityIcon}
            title="No activity yet"
            description="Actions like pairing devices, quick actions, and file transfers will appear here."
          />
        ) : (
          <ul className="divide-y divide-white/5">
            {items.map((item, i) => (
              <motion.li
                key={item.id}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: Math.min(i * 0.02, 0.4) }}
                className="flex items-start gap-4 px-5 py-3.5"
              >
                <div className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary/70 shadow-glow" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-white">{item.action}</span>
                    <Badge tone={severityTone[item.severity]}>
                      {item.severity}
                    </Badge>
                    <Badge tone="neutral">{item.category}</Badge>
                  </div>
                  <p className="mt-0.5 text-sm text-zinc-400">{item.description}</p>
                  <p className="mt-0.5 text-xs text-zinc-600">
                    {item.deviceName ?? "Account"} · {new Date(item.createdAt).toLocaleString()}
                  </p>
                </div>
              </motion.li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
