import { cn } from "../../lib/utils";

interface RingProps {
  value: number | null;
  size?: number;
  stroke?: number;
  label?: string;
  className?: string;
}

export function ProgressRing({ value, size = 56, stroke = 6, label, className }: RingProps) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const normalized = value === null ? 0 : Math.min(100, Math.max(0, value));
  const offset = circumference - (normalized / 100) * circumference;

  const color =
    value === null
      ? "#3f3f46"
      : normalized > 85
        ? "var(--danger)"
        : normalized > 60
          ? "var(--warning)"
          : "var(--primary)";

  return (
    <div className={cn("relative inline-flex items-center justify-center", className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 0.6s ease, stroke 0.4s ease" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display text-sm font-semibold text-white">
          {label ?? (value === null ? "—" : `${normalized}%`)}
        </span>
      </div>
    </div>
  );
}

export function ProgressBar({ value, className }: { value: number | null; className?: string }) {
  const normalized = value === null ? 0 : Math.min(100, Math.max(0, value));
  const color =
    value === null
      ? "#3f3f46"
      : normalized > 85
        ? "var(--danger)"
        : normalized > 60
          ? "var(--warning)"
          : "var(--primary)";
  return (
    <div className={cn("h-1.5 w-full overflow-hidden rounded-full bg-white/8", className)}>
      <div
        className="h-full rounded-full transition-all duration-500"
        style={{ width: `${normalized}%`, background: color, boxShadow: `0 0 8px ${color}` }}
      />
    </div>
  );
}
