import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  FileCheck2,
  LifeBuoy,
  Users,
  Workflow,
} from "lucide-react";
import { AutomationActivityChart } from "@/components/charts/automation-activity-chart";
import { DepartmentStatsChart } from "@/components/charts/department-stats-chart";
import { StatusBadge } from "@/components/ui/badge";
import { CardHeader, SectionCard } from "@/components/ui/card";
import { KpiCard } from "@/components/ui/kpi-card";
import { PageHeader } from "@/components/ui/page-header";
import {
  DEPARTMENT_TONE,
  EXECUTION_STATUS_TONE,
  WORKFLOW_HEALTH_TONE,
} from "@/lib/badge-styles";
import { formatDateTime, formatDuration, formatNumber } from "@/lib/formatters";
import { getOverviewDashboardData } from "@/lib/services/operations-service";

export const metadata: Metadata = {
  title: "Operations Overview | OpsCopilot AI",
  description:
    "Unified visibility across AI-assisted Sales, Finance, and Customer Support workflows.",
};

export default function OverviewPage() {
  const {
    metrics,
    activitySeries,
    departmentStats,
    recentActivities,
    workflowHealth,
  } = getOverviewDashboardData();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Operations Overview"
        description="Unified visibility across AI-assisted Sales, Finance, and Customer Support workflows."
        badge={
          <StatusBadge tone="purple" dot>
            Sample Dataset
          </StatusBadge>
        }
        actions={
          <Link
            href="/history"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs transition-colors hover:border-blue-300 hover:text-blue-700"
          >
            View Execution Logs
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        }
      />

      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Total Leads Processed"
          value={formatNumber(metrics.totalLeadsProcessed)}
          deltaLabel={metrics.leadsDeltaLabel}
          icon={Users}
          accent="blue"
        />
        <KpiCard
          title="Invoices Processed"
          value={formatNumber(metrics.invoicesProcessed)}
          deltaLabel={metrics.invoicesDeltaLabel}
          icon={FileCheck2}
          accent="indigo"
        />
        <KpiCard
          title="Support Tickets Resolved"
          value={formatNumber(metrics.supportTicketsResolved)}
          deltaLabel={metrics.supportDeltaLabel}
          icon={LifeBuoy}
          accent="purple"
        />
        <KpiCard
          title="Estimated Hours Saved"
          value={`${formatNumber(metrics.estimatedHoursSaved)} hrs`}
          deltaLabel={metrics.hoursDeltaLabel}
          icon={Clock}
          accent="emerald"
        />
      </div>

      {/* Primary Charts Row */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <SectionCard className="xl:col-span-2">
          <CardHeader
            title="Business Automation Activity"
            subtitle="Daily sample task throughput and estimated time savings across departments"
            className="mb-4"
          />
          <AutomationActivityChart data={activitySeries} />
        </SectionCard>

        <SectionCard>
          <CardHeader
            title="Department-Wise Statistics"
            subtitle="Automated volume, success rate & cycle times"
            className="mb-4"
          />
          <DepartmentStatsChart stats={departmentStats} />
        </SectionCard>
      </div>

      {/* Bottom Operations Row: Recent Activities + Workflow Status Indicators */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <SectionCard className="lg:col-span-3" noPadding>
          <div className="border-b border-slate-200/80 px-5 py-4 sm:px-6">
            <CardHeader
              title="Recent Automation Activities"
              subtitle="Latest sample workflow runs across Sales, Finance, and Support"
              action={
                <Link
                  href="/history"
                  className="text-xs font-semibold text-blue-600 hover:text-blue-700"
                >
                  All logs →
                </Link>
              }
            />
          </div>
          <div className="divide-y divide-slate-100">
            {recentActivities.map((activity) => (
              <div
                key={activity.id}
                className="flex flex-col gap-2 px-5 py-3.5 transition-colors hover:bg-slate-50/70 sm:flex-row sm:items-center sm:justify-between sm:px-6"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-slate-900">
                      {activity.workflowName}
                    </span>
                    <StatusBadge tone={DEPARTMENT_TONE[activity.department]}>
                      {activity.department}
                    </StatusBadge>
                  </div>
                  <p className="text-xs text-slate-500">{activity.resultSummary}</p>
                </div>

                <div className="flex shrink-0 items-center gap-3 sm:flex-col sm:items-end sm:gap-1">
                  <StatusBadge tone={EXECUTION_STATUS_TONE[activity.status]} dot>
                    {activity.status}
                  </StatusBadge>
                  <span className="text-[11px] text-slate-400">
                    {formatDateTime(activity.executedAt)} · {formatDuration(activity.durationMs)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </SectionCard>

        <SectionCard className="lg:col-span-2" noPadding>
          <div className="border-b border-slate-200/80 px-5 py-4 sm:px-6">
            <CardHeader
              title="Workflow Status Indicators"
              subtitle="Pipeline readiness & sample health monitors"
              action={
                <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                  <Workflow className="h-3.5 w-3.5 text-purple-600" aria-hidden="true" />
                  {workflowHealth.length} Pipelines
                </span>
              }
            />
          </div>
          <div className="divide-y divide-slate-100">
            {workflowHealth.map((wf) => (
              <div key={wf.id} className="space-y-2 px-5 py-4 sm:px-6">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">
                      {wf.name}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-slate-500">
                      {wf.pipeline}
                    </p>
                  </div>
                  <StatusBadge tone={WORKFLOW_HEALTH_TONE[wf.status]} dot>
                    {wf.status}
                  </StatusBadge>
                </div>

                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                    {wf.successRate}% sample reliability
                  </span>
                  <span>Last run: {wf.lastRunLabel}</span>
                </div>
              </div>
            ))}
          </div>
        </SectionCard>
      </div>
    </div>
  );
}
