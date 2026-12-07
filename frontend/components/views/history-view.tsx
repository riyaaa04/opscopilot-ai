"use client";

import { useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  History,
  XCircle,
} from "lucide-react";
import { StatusBadge } from "@/components/ui/badge";
import { SectionCard } from "@/components/ui/card";
import { DataTableToolbar } from "@/components/ui/data-table-toolbar";
import { KpiCard } from "@/components/ui/kpi-card";
import { PageHeader } from "@/components/ui/page-header";
import { DEPARTMENT_TONE, EXECUTION_STATUS_TONE } from "@/lib/badge-styles";
import { formatDateTime, formatDuration } from "@/lib/formatters";
import type { AutomationExecutionLog } from "@/types/operations";

interface HistoryViewProps {
  logs: AutomationExecutionLog[];
}

export function HistoryView({ logs }: HistoryViewProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("All");

  const counts = useMemo(() => {
    return {
      All: logs.length,
      Success: logs.filter((l) => l.status === "Success").length,
      Warning: logs.filter((l) => l.status === "Warning").length,
      Failed: logs.filter((l) => l.status === "Failed").length,
    };
  }, [logs]);

  const totalRecords = useMemo(
    () => logs.reduce((sum, l) => sum + l.recordsProcessed, 0),
    [logs]
  );

  const avgDurationMs = useMemo(() => {
    if (logs.length === 0) return 0;
    return Math.round(
      logs.reduce((sum, l) => sum + l.durationMs, 0) / logs.length
    );
  }, [logs]);

  const filteredLogs = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return logs.filter((log) => {
      const matchesStatus =
        statusFilter === "All" || log.status === statusFilter;
      const matchesQuery =
        !query ||
        log.runId.toLowerCase().includes(query) ||
        log.workflowName.toLowerCase().includes(query) ||
        log.department.toLowerCase().includes(query) ||
        log.resultSummary.toLowerCase().includes(query);
      return matchesStatus && matchesQuery;
    });
  }, [logs, searchQuery, statusFilter]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Automation History"
        description="Audit trail of workflow executions, execution durations, status outcomes, and result summaries."
        badge={
          <StatusBadge tone="slate" dot>
            Sample Logs ({logs.length})
          </StatusBadge>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Sample Executions"
          value={String(logs.length)}
          deltaLabel={`${totalRecords} total records processed`}
          icon={History}
          accent="blue"
        />
        <KpiCard
          title="Successful Runs"
          value={String(counts.Success)}
          deltaLabel="Completed without warnings"
          icon={CheckCircle2}
          accent="emerald"
        />
        <KpiCard
          title="Warnings / Failures"
          value={`${counts.Warning + counts.Failed}`}
          deltaLabel={`${counts.Warning} warnings · ${counts.Failed} failed`}
          icon={AlertTriangle}
          accent="purple"
        />
        <KpiCard
          title="Avg Execution Time"
          value={formatDuration(avgDurationMs)}
          deltaLabel="Across sample runs"
          icon={Clock}
          accent="indigo"
        />
      </div>

      <SectionCard noPadding>
        <DataTableToolbar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder="Search run ID, workflow, result summary..."
          activeFilter={statusFilter}
          onFilterChange={setStatusFilter}
          filterOptions={[
            { label: "All Runs", value: "All", count: counts.All },
            { label: "Success", value: "Success", count: counts.Success },
            { label: "Warning", value: "Warning", count: counts.Warning },
            { label: "Failed", value: "Failed", count: counts.Failed },
          ]}
          totalVisible={filteredLogs.length}
          totalCount={logs.length}
          itemLabel="runs"
        />

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th scope="col" className="px-5 py-3.5">Workflow Name</th>
                <th scope="col" className="px-4 py-3.5">Execution Time</th>
                <th scope="col" className="px-4 py-3.5">Status</th>
                <th scope="col" className="px-5 py-3.5">Result Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-6 py-12 text-center text-sm text-slate-500">
                    No sample execution logs match your current search or filter.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => (
                  <tr
                    key={log.id}
                    className="align-top transition-colors hover:bg-slate-50/70"
                  >
                    <td className="px-5 py-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-slate-900">
                          {log.workflowName}
                        </span>
                        <StatusBadge tone={DEPARTMENT_TONE[log.department]}>
                          {log.department}
                        </StatusBadge>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono text-slate-600">{log.runId}</span>
                        <span aria-hidden="true">·</span>
                        <span>Trigger: {log.triggerSource}</span>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 text-xs text-slate-700">
                      <div className="font-medium text-slate-900">
                        {formatDateTime(log.executedAt)}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1 text-slate-500">
                        <Activity className="h-3 w-3 text-blue-500" aria-hidden="true" />
                        Duration: {formatDuration(log.durationMs)}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-4">
                      <StatusBadge tone={EXECUTION_STATUS_TONE[log.status]} dot>
                        {log.status === "Failed" ? (
                          <XCircle className="h-3 w-3" aria-hidden="true" />
                        ) : null}
                        {log.status}
                      </StatusBadge>
                    </td>
                    <td className="max-w-md px-5 py-4">
                      <p className="text-xs leading-relaxed text-slate-700">
                        {log.resultSummary}
                      </p>
                      <p className="mt-1 text-[11px] font-medium text-slate-400">
                        {log.recordsProcessed} records processed
                      </p>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}
