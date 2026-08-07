import { cn } from "../../lib/utils";

type Tone = "online" | "offline" | "primary" | "success" | "warning" | "danger" | "neutral";

const tones: Record<Tone, string> = {
  online: "bg-success/15 text-success border-success/30",
  offline: "bg-zinc-500/15 text-zinc-400 border-zinc-500/30",
  primary: "bg-primary/15 text-primary border-primary/30",
  success: "bg-success/15 text-success border-success/30",
  warning: "bg-warning/15 text-warning border-warning/30",
  danger: "bg-danger/15 text-danger border-danger/30",
  neutral: "bg-white/5 text-zinc-300 border-white/10",
};

export function Badge({
  children,
  tone = "neutral",
  className,
}: {
  children: React.ReactNode;
  tone?: Tone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide",
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  );
}
