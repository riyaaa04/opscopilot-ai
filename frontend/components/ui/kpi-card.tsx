import type { LucideIcon } from "lucide-react";

type KpiAccent = "blue" | "purple" | "indigo" | "emerald";

const ACCENT_MAP: Record<
  KpiAccent,
  { iconBg: string; iconText: string; badgeBg: string; badgeText: string; borderHover: string }
> = {
  blue: {
    iconBg: "bg-blue-50 ring-1 ring-blue-100",
    iconText: "text-blue-600",
    badgeBg: "bg-blue-50/80",
    badgeText: "text-blue-700",
    borderHover: "hover:border-blue-200",
  },
  purple: {
    iconBg: "bg-purple-50 ring-1 ring-purple-100",
    iconText: "text-purple-600",
    badgeBg: "bg-purple-50/80",
    badgeText: "text-purple-700",
    borderHover: "hover:border-purple-200",
  },
  indigo: {
    iconBg: "bg-indigo-50 ring-1 ring-indigo-100",
    iconText: "text-indigo-600",
    badgeBg: "bg-indigo-50/80",
    badgeText: "text-indigo-700",
    borderHover: "hover:border-indigo-200",
  },
  emerald: {
    iconBg: "bg-emerald-50 ring-1 ring-emerald-100",
    iconText: "text-emerald-600",
    badgeBg: "bg-emerald-50/80",
    badgeText: "text-emerald-700",
    borderHover: "hover:border-emerald-200",
  },
};

interface KpiCardProps {
  title: string;
  value: string;
  deltaLabel?: string;
  icon: LucideIcon;
  accent?: KpiAccent;
}

export function KpiCard({
  title,
  value,
  deltaLabel,
  icon: Icon,
  accent = "blue",
}: KpiCardProps) {
  const styles = ACCENT_MAP[accent];

  return (
    <div
      className={`rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors ${styles.borderHover}`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            {title}
          </p>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">
            {value}
          </p>
        </div>
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${styles.iconBg}`}
        >
          <Icon className={`h-5 w-5 ${styles.iconText}`} aria-hidden="true" />
        </div>
      </div>
      {deltaLabel ? (
        <div className="mt-3 flex items-center">
          <span
            className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${styles.badgeBg} ${styles.badgeText}`}
          >
            {deltaLabel}
          </span>
        </div>
      ) : null}
    </div>
  );
}
