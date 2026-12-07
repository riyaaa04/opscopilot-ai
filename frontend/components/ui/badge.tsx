import type { ReactNode } from "react";

export type BadgeTone =
  | "blue"
  | "purple"
  | "emerald"
  | "amber"
  | "rose"
  | "slate"
  | "indigo";

const TONE_STYLES: Record<BadgeTone, string> = {
  blue: "bg-blue-50 text-blue-700 ring-blue-200/80",
  purple: "bg-purple-50 text-purple-700 ring-purple-200/80",
  emerald: "bg-emerald-50 text-emerald-700 ring-emerald-200/80",
  amber: "bg-amber-50 text-amber-800 ring-amber-200/80",
  rose: "bg-rose-50 text-rose-700 ring-rose-200/80",
  slate: "bg-slate-100 text-slate-700 ring-slate-200/80",
  indigo: "bg-indigo-50 text-indigo-700 ring-indigo-200/80",
};

interface StatusBadgeProps {
  children: ReactNode;
  tone?: BadgeTone;
  dot?: boolean;
  className?: string;
}

const DOT_COLORS: Record<BadgeTone, string> = {
  blue: "bg-blue-500",
  purple: "bg-purple-500",
  emerald: "bg-emerald-500",
  amber: "bg-amber-500",
  rose: "bg-rose-500",
  slate: "bg-slate-400",
  indigo: "bg-indigo-500",
};

export function StatusBadge({
  children,
  tone = "slate",
  dot = false,
  className = "",
}: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${TONE_STYLES[tone]} ${className}`}
    >
      {dot ? (
        <span className={`h-1.5 w-1.5 rounded-full ${DOT_COLORS[tone]}`} aria-hidden="true" />
      ) : null}
      {children}
    </span>
  );
}
