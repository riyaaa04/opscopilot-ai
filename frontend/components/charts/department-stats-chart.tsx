"use client";

import { useSyncExternalStore } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DepartmentStat } from "@/types/operations";

interface DepartmentStatsChartProps {
  stats: DepartmentStat[];
}

const DEPARTMENT_COLORS: Record<string, string> = {
  Sales: "#2563eb",
  Finance: "#4f46e5",
  Support: "#7c3aed",
};

const emptySubscribe = () => () => {};

function useIsClient(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

export function DepartmentStatsChart({ stats }: DepartmentStatsChartProps) {
  const isClient = useIsClient();

  return (
    <div className="space-y-4">
      <div className="h-52 w-full">
        {isClient ? (
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <BarChart data={stats} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis
                dataKey="department"
                tick={{ fill: "#475569", fontSize: 12, fontWeight: 500 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: "#64748b", fontSize: 12 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: "rgba(148, 163, 184, 0.1)" }}
                contentStyle={{
                  backgroundColor: "#ffffff",
                  borderColor: "#e2e8f0",
                  borderRadius: "10px",
                  boxShadow: "0 10px 25px -5px rgba(15, 23, 42, 0.08)",
                  fontSize: "12px",
                }}
              />
              <Bar dataKey="automatedTasks" name="Automated Tasks" radius={[6, 6, 0, 0]} maxBarSize={48}>
                {stats.map((entry) => (
                  <Cell
                    key={entry.department}
                    fill={DEPARTMENT_COLORS[entry.department] ?? "#2563eb"}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-full w-full animate-pulse rounded-lg bg-slate-100" />
        )}
      </div>

      <div className="space-y-2.5 border-t border-slate-100 pt-3">
        {stats.map((dept) => (
          <div
            key={dept.department}
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50/80 px-3 py-2 text-xs"
          >
            <div className="flex items-center gap-2">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: DEPARTMENT_COLORS[dept.department] ?? "#2563eb" }}
              />
              <span className="font-semibold text-slate-800">{dept.department}</span>
            </div>
            <div className="flex items-center gap-2.5 whitespace-nowrap text-slate-600">
              <span>
                <strong className="font-semibold text-slate-900">{dept.successRate}%</strong> success
              </span>
              <span>
                <strong className="font-semibold text-slate-900">{dept.hoursSaved}h</strong> saved
              </span>
              <span className="hidden xl:inline text-slate-500">Avg {dept.avgCycleTime}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
