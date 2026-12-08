"use client";

import { useState } from "react";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Database,
  Flame,
  Loader2,
  Mail,
  MailCheck,
  Snowflake,
  Sparkles,
  Sun,
  Target,
  X,
} from "lucide-react";
import { FollowUpEmailPanel } from "@/components/sales/follow-up-email-panel";
import { ReplyAnalysisPanel } from "@/components/sales/reply-analysis-panel";
import { StatusBadge } from "@/components/ui/badge";
import { FOLLOW_UP_TONE, LEAD_TEMPERATURE_TONE } from "@/lib/badge-styles";
import { formatDateTime, formatLeadBudget } from "@/lib/formatters";
import { LEAD_SCORING_RUBRIC, PRIORITY_SCORE_BANDS } from "@/lib/sales/scoring-rubric";
import type { FollowUpStatus, LeadTemperature, SalesLead } from "@/types/operations";

interface LeadDetailsDrawerProps {
  lead: SalesLead | null;
  onClose: () => void;
  onFollowUpUpdated: (updatedLead: SalesLead) => void;
}

const TEMPERATURE_ICON: Record<LeadTemperature, typeof Flame> = {
  Hot: Flame,
  Warm: Sun,
  Cold: Snowflake,
};

const FOLLOW_UP_OPTIONS: FollowUpStatus[] = [
  "Follow-Up Required",
  "Scheduled",
  "Sequence Active",
  "Awaiting Reply",
  "Replied",
  "Qualified Call Booked",
  "Nurture Queue",
  "Completed",
];

export function LeadDetailsDrawer({
  lead,
  onClose,
  onFollowUpUpdated,
}: LeadDetailsDrawerProps) {
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [updateError, setUpdateError] = useState<string | null>(null);

  if (!lead) return null;

  const TempIcon = TEMPERATURE_ICON[lead.temperature] ?? Snowflake;
  const tempTone = LEAD_TEMPERATURE_TONE[lead.temperature] ?? "slate";
  const followUpTone = FOLLOW_UP_TONE[lead.followUpStatus] ?? "slate";
  const scoreBand = PRIORITY_SCORE_BANDS[lead.temperature] ?? PRIORITY_SCORE_BANDS.Cold;
  const isLiveLead = lead.dataSource === "live";

  async function handleStatusChange(nextStatus: FollowUpStatus) {
    if (!lead || nextStatus === lead.followUpStatus) return;
    setUpdateError(null);

    if (!isLiveLead) {
      onFollowUpUpdated({
        ...lead,
        followUpStatus: nextStatus,
        requiresFollowUp: nextStatus !== "Completed" && nextStatus !== "Nurture Queue",
        lastUpdated: new Date().toISOString(),
      });
      return;
    }

    setUpdatingStatus(true);
    try {
      const response = await fetch(`/api/sales/leads/${encodeURIComponent(lead.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ followUpStatus: nextStatus }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        lead?: SalesLead;
        error?: string;
      };

      if (!response.ok || !data.lead) {
        throw new Error(data.error || `Failed to update status (HTTP ${response.status}).`);
      }

      onFollowUpUpdated(data.lead);
    } catch (error) {
      setUpdateError(
        error instanceof Error ? error.message : "Failed to update follow-up status."
      );
    } finally {
      setUpdatingStatus(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lead-drawer-title"
    >
      <div
        className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
        onClick={onClose}
      />

      <aside className="relative z-10 flex h-full w-full max-w-xl flex-col border-l border-slate-200 bg-white shadow-2xl">
        {/* Drawer Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 bg-slate-50/80 px-6 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="lead-drawer-title"
                className="truncate text-lg font-semibold text-slate-950"
              >
                {lead.name}
              </h2>
              <StatusBadge tone={tempTone}>
                <TempIcon className="h-3.5 w-3.5" aria-hidden="true" />
                {lead.temperature}
              </StatusBadge>
              <StatusBadge tone={isLiveLead ? "emerald" : "slate"} dot>
                {isLiveLead ? "Live · MongoDB" : "Sample"}
              </StatusBadge>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1">
                <Building2 className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                {lead.company}
              </span>
              <span className="inline-flex items-center gap-1">
                <Mail className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                {lead.email}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
            aria-label="Close lead details"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Drawer Content */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {updateError ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
              <span>{updateError}</span>
            </div>
          ) : null}

          {/* Score & Budget Summary */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <Target className="h-3.5 w-3.5 text-purple-600" aria-hidden="true" />
                  Lead Score
                </span>
                <span className="font-semibold text-slate-900">
                  {lead.qualificationScore}/100
                </span>
              </div>
              <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-blue-600 to-purple-600"
                  style={{ width: `${Math.min(100, Math.max(0, lead.qualificationScore))}%` }}
                />
              </div>
              <p className="mt-2 text-[11px] text-slate-500">
                Band {scoreBand.min}–{scoreBand.max}: {scoreBand.sla}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-slate-500">Estimated Budget</p>
                {lead.currency ? (
                  <StatusBadge tone={lead.currency === "INR" ? "purple" : "blue"}>
                    {lead.currency}
                  </StatusBadge>
                ) : null}
              </div>
              <p className="mt-1 text-xl font-semibold text-slate-950">
                {formatLeadBudget(lead.budget, lead.currency, lead.budgetDisplay)}
              </p>
              <p className="mt-1.5 text-[11px] text-slate-500">
                Updated {formatDateTime(lead.lastUpdated)}
              </p>
            </div>
          </div>

          {/* Score Breakdown (100-Point Framework) */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                <Target className="h-4 w-4 text-blue-600" aria-hidden="true" />
                100-Point Score Breakdown
              </span>
              <span className="text-[11px] font-semibold text-slate-600">
                Total: {lead.qualificationScore} / 100
              </span>
            </div>

            {lead.scoreBreakdown && lead.scoreBreakdown.length > 0 ? (
              <div className="space-y-3 pt-1">
                {lead.scoreBreakdown.map((item) => {
                  const pct =
                    item.maxScore > 0
                      ? Math.min(100, Math.max(0, (item.score / item.maxScore) * 100))
                      : 0;
                  const barTone =
                    pct >= 75
                      ? "bg-gradient-to-r from-blue-600 to-purple-600"
                      : pct >= 45
                        ? "bg-amber-500"
                        : "bg-rose-500";

                  return (
                    <div key={item.key || item.label} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-slate-800">{item.label}</span>
                        <span className="font-semibold tabular-nums text-slate-900">
                          {item.score} / {item.maxScore}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full transition-all ${barTone}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <p className="text-[11px] leading-relaxed text-slate-500">
                        {item.explanation}
                      </p>
                    </div>
                  );
                })}
                <div className="flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
                  <span>Criterion Sum</span>
                  <span className="font-semibold text-slate-800">
                    {Math.round(
                      lead.scoreBreakdown.reduce((sum, item) => sum + item.score, 0) * 10
                    ) / 10}{" "}
                    / 100 ({lead.temperature.toUpperCase()})
                  </span>
                </div>
              </div>
            ) : (
              <div className="space-y-2 rounded-lg bg-slate-50 p-3 text-xs text-slate-500">
                <p>
                  Per-criterion breakdown was not stored on this earlier record. New submissions are evaluated across:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {LEAD_SCORING_RUBRIC.map((dim) => (
                    <span
                      key={dim.key}
                      className="rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 ring-1 ring-slate-200"
                    >
                      {dim.label} ({dim.maxPoints})
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Requirements & Customer Enquiry */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Product / Requirements
              </p>
              <p className="mt-1 text-sm font-medium text-slate-900">
                {lead.requirements || "Not specified"}
              </p>
            </div>

            {lead.enquiryMessage ? (
              <div className="border-t border-slate-100 pt-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Customer Enquiry
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  {lead.enquiryMessage}
                </p>
              </div>
            ) : null}
          </div>

          {/* AI Qualification Analysis */}
          <div className="space-y-4 rounded-xl border border-purple-200/70 bg-gradient-to-br from-blue-50/40 to-purple-50/50 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                <Sparkles className="h-4 w-4 text-purple-600" aria-hidden="true" />
                AI Qualification Analysis
              </span>
              <span className="text-[11px] font-medium text-slate-500">
                Source: {lead.source}
              </span>
            </div>

            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Reasoning
              </p>
              <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-slate-700">
                {lead.reasoning || lead.aiQualificationResult}
              </p>
            </div>

            <div className="border-t border-purple-200/50 pt-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Suggested Next Action
              </p>
              <p className="mt-1 whitespace-pre-line text-xs font-medium leading-relaxed text-slate-900">
                {lead.suggestedAction || "Review lead details and schedule follow-up."}
              </p>
            </div>
          </div>

          {/* Generated AI Reply & Follow-up Email Preview / Approval */}
          <FollowUpEmailPanel
            key={lead.id}
            lead={lead}
            onLeadUpdated={onFollowUpUpdated}
          />

          {/* Customer Reply Section */}
          {lead.followUpStatus === "Replied" ||
          lead.repliedAt ||
          lead.lastReplyFrom ||
          lead.lastReplySnippet ||
          lead.replyAnalysis ? (
            <div
              role="status"
              className="space-y-2.5 rounded-xl border border-purple-200 bg-purple-50/75 p-4 text-xs text-purple-950"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-semibold text-purple-950">
                  <MailCheck className="h-4 w-4 text-purple-600" aria-hidden="true" />
                  Customer Reply
                </span>
                {lead.repliedAt ? (
                  <span className="text-[11px] font-medium text-purple-800">
                    Replied {formatDateTime(lead.repliedAt)}
                  </span>
                ) : null}
              </div>

              <div className="space-y-1.5 text-[11px] text-purple-900">
                {lead.lastReplyFrom ? (
                  <p className="break-all">
                    <span className="font-medium">From:</span> {lead.lastReplyFrom}
                  </p>
                ) : null}
                {lead.lastReplyMessageId ? (
                  <p className="break-all">
                    <span className="font-medium">Reply Message ID:</span>{" "}
                    <code className="rounded bg-purple-100/80 px-1 py-0.5 font-mono text-[10px]">
                      {lead.lastReplyMessageId}
                    </code>
                  </p>
                ) : null}
                {lead.lastReplySnippet ? (
                  <p className="whitespace-pre-line rounded-lg bg-white/90 p-2.5 text-xs leading-relaxed text-purple-950 ring-1 ring-purple-200/80">
                    {lead.lastReplySnippet}
                  </p>
                ) : (
                  <p className="text-purple-800">
                    Customer reply received on Gmail thread
                    {lead.gmailThreadId ? ` (${lead.gmailThreadId})` : ""}.
                  </p>
                )}
              </div>
            </div>
          ) : null}

          {/* Incoming Customer Reply Analysis & Manual Approval Draft */}
          {lead.replyAnalysis ? (
            <ReplyAnalysisPanel
              key={`${lead.id}-${lead.replyAnalysis.analyzedAt || "analysis"}`}
              lead={lead}
              onLeadUpdated={onFollowUpUpdated}
            />
          ) : null}

          {/* Follow-Up Management */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-slate-900">Follow-Up Workflow</p>
                <p className="text-[11px] text-slate-500">
                  {isLiveLead
                    ? "Changes persist directly to MongoDB."
                    : "Sample preview record (changes stay in local browser session only)."}
                </p>
              </div>
              <StatusBadge tone={followUpTone} dot>
                {lead.followUpStatus}
              </StatusBadge>
            </div>

            <div className="mt-3 flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <select
                  aria-label="Update follow-up status"
                  value={lead.followUpStatus}
                  disabled={updatingStatus}
                  onChange={(e) => handleStatusChange(e.target.value as FollowUpStatus)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:opacity-60"
                >
                  {FOLLOW_UP_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                disabled={updatingStatus || lead.followUpStatus === "Completed"}
                onClick={() => handleStatusChange("Completed")}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {updatingStatus ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                Mark Completed
              </button>
            </div>
          </div>
        </div>

        {/* Drawer Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50/80 px-6 py-3 text-[11px] text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <Database className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            Record ID: <code className="font-mono">{lead.id}</code>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="font-semibold text-slate-700 hover:text-slate-950"
          >
            Done
          </button>
        </div>
      </aside>
    </div>
  );
}
