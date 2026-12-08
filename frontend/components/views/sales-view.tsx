"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  BellRing,
  CheckCircle2,
  Database,
  Eye,
  Flame,
  Mail,
  Plus,
  RefreshCw,
  Snowflake,
  Sparkles,
  Sun,
  Users,
  Webhook,
} from "lucide-react";
import { AddLeadModal } from "@/components/sales/add-lead-modal";
import { LeadDetailsDrawer } from "@/components/sales/lead-details-drawer";
import { StatusBadge } from "@/components/ui/badge";
import { SectionCard } from "@/components/ui/card";
import { DataTableToolbar } from "@/components/ui/data-table-toolbar";
import { KpiCard } from "@/components/ui/kpi-card";
import { PageHeader } from "@/components/ui/page-header";
import { FOLLOW_UP_TONE, LEAD_TEMPERATURE_TONE } from "@/lib/badge-styles";
import { formatLeadBudget } from "@/lib/formatters";
import { isSalesWebhookConfigured } from "@/lib/sales/n8n-client";
import { isFollowUpRequired } from "@/lib/sales/scoring-rubric";
import type { LeadTemperature, SalesLead } from "@/types/operations";

interface SalesViewProps {
  sampleLeads: SalesLead[];
}

const TEMPERATURE_ICON: Record<LeadTemperature, typeof Flame> = {
  Hot: Flame,
  Warm: Sun,
  Cold: Snowflake,
};

export function SalesView({ sampleLeads }: SalesViewProps) {
  const [liveLeads, setLiveLeads] = useState<SalesLead[]>([]);
  const [sampleState, setSampleState] = useState<SalesLead[]>(sampleLeads);
  const [showSampleData, setShowSampleData] = useState(true);
  const [databaseConfigured, setDatabaseConfigured] = useState<boolean | null>(null);
  const [databaseError, setDatabaseError] = useState<string | null>(null);
  const [isLoadingLive, setIsLoadingLive] = useState(true);

  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<string>("All");
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [recentNotice, setRecentNotice] = useState<string | null>(null);

  const webhookConfigured = isSalesWebhookConfigured();

  const loadLiveLeads = useCallback(async () => {
    const response = await fetch("/api/sales/leads", { cache: "no-store" });
    const data = (await response.json().catch(() => ({}))) as {
      leads?: SalesLead[];
      databaseConfigured?: boolean;
      error?: string;
    };

    return {
      ok: response.ok,
      status: response.status,
      leads: Array.isArray(data.leads) ? data.leads : [],
      databaseConfigured: Boolean(data.databaseConfigured),
      error: data.error,
    };
  }, []);

  const fetchLiveLeads = useCallback(async () => {
    setIsLoadingLive(true);
    setDatabaseError(null);
    try {
      const result = await loadLiveLeads();
      setDatabaseConfigured(result.databaseConfigured);
      if (!result.ok || result.error) {
        setDatabaseError(
          result.error || `Could not load live leads (HTTP ${result.status}).`
        );
        setLiveLeads([]);
      } else {
        setLiveLeads(result.leads);
      }
    } catch {
      setDatabaseError("Unable to reach /api/sales/leads to check MongoDB leads.");
      setLiveLeads([]);
    } finally {
      setIsLoadingLive(false);
    }
  }, [loadLiveLeads]);

  useEffect(() => {
    let cancelled = false;

    loadLiveLeads()
      .then((result) => {
        if (cancelled) return;
        setDatabaseConfigured(result.databaseConfigured);
        if (!result.ok || result.error) {
          setDatabaseError(
            result.error || `Could not load live leads (HTTP ${result.status}).`
          );
          setLiveLeads([]);
        } else {
          setDatabaseError(null);
          setLiveLeads(result.leads);
        }
      })
      .catch(() => {
        if (cancelled) return;
        setDatabaseError("Unable to reach /api/sales/leads to check MongoDB leads.");
        setLiveLeads([]);
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingLive(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [loadLiveLeads]);

  const combinedLeads = useMemo(() => {
    if (!showSampleData) return liveLeads;
    return [...liveLeads, ...sampleState];
  }, [liveLeads, sampleState, showSampleData]);

  const counts = useMemo(() => {
    return {
      All: combinedLeads.length,
      Hot: combinedLeads.filter((l) => l.temperature === "Hot").length,
      Warm: combinedLeads.filter((l) => l.temperature === "Warm").length,
      Cold: combinedLeads.filter((l) => l.temperature === "Cold").length,
      FollowUp: combinedLeads.filter((l) => isFollowUpRequired(l)).length,
    };
  }, [combinedLeads]);

  const filteredLeads = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return combinedLeads.filter((lead) => {
      const matchesFilter =
        activeFilter === "All"
          ? true
          : activeFilter === "FollowUp"
            ? isFollowUpRequired(lead)
            : lead.temperature === activeFilter;

      const matchesQuery =
        !query ||
        lead.name.toLowerCase().includes(query) ||
        lead.company.toLowerCase().includes(query) ||
        lead.email.toLowerCase().includes(query) ||
        (lead.requirements ?? "").toLowerCase().includes(query) ||
        lead.aiQualificationResult.toLowerCase().includes(query);

      return matchesFilter && matchesQuery;
    });
  }, [combinedLeads, searchQuery, activeFilter]);

  const selectedLead = useMemo(
    () => combinedLeads.find((lead) => lead.id === selectedLeadId) ?? null,
    [combinedLeads, selectedLeadId]
  );

  function handleLeadCreated(newLead: SalesLead) {
    setLiveLeads((prev) => [newLead, ...prev]);
    setSelectedLeadId(newLead.id);
    setRecentNotice(
      `Qualified and saved "${newLead.name}" (${newLead.temperature} · Score ${newLead.qualificationScore}/100) to MongoDB.`
    );
  }

  function handleFollowUpUpdated(updatedLead: SalesLead) {
    if (updatedLead.dataSource === "live") {
      setLiveLeads((prev) =>
        prev.map((item) => (item.id === updatedLead.id ? updatedLead : item))
      );
    } else {
      setSampleState((prev) =>
        prev.map((item) => (item.id === updatedLead.id ? updatedLead : item))
      );
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sales Automation"
        description="AI-powered inbound lead qualification, rule-based scoring, and MongoDB pipeline management."
        badge={
          <StatusBadge tone={liveLeads.length > 0 ? "emerald" : "blue"} dot>
            {liveLeads.length > 0
              ? `${liveLeads.length} Live · ${showSampleData ? `${sampleState.length} Sample` : "Sample Hidden"}`
              : `Sample Preview (${sampleState.length})`}
          </StatusBadge>
        }
        actions={
          <>
            <button
              type="button"
              onClick={() => void fetchLiveLeads()}
              disabled={isLoadingLive}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-xs transition-colors hover:border-blue-300 hover:text-blue-700 disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isLoadingLive ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              Refresh Leads
            </button>
            <button
              type="button"
              onClick={() => setIsAddModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-purple-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition-opacity hover:opacity-95"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add New Lead
            </button>
          </>
        }
      />

      {/* Live Workflow & Database Status Strip */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200/90 bg-white px-4 py-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="inline-flex items-center gap-1.5 text-slate-700">
            <Webhook className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
            <span>n8n Sales Webhook:</span>
            <StatusBadge tone={webhookConfigured ? "emerald" : "amber"} dot>
              {webhookConfigured ? "Configured" : "Not Configured"}
            </StatusBadge>
          </span>

          <span className="hidden text-slate-300 sm:inline">|</span>

          <span className="inline-flex items-center gap-1.5 text-slate-700">
            <Database className="h-3.5 w-3.5 text-purple-600" aria-hidden="true" />
            <span>MongoDB Store:</span>
            {isLoadingLive && databaseConfigured === null ? (
              <StatusBadge tone="slate">Checking...</StatusBadge>
            ) : databaseError ? (
              <StatusBadge tone="rose" dot>Connection Error</StatusBadge>
            ) : databaseConfigured ? (
              <StatusBadge tone="emerald" dot>
                Connected ({liveLeads.length} saved)
              </StatusBadge>
            ) : (
              <StatusBadge tone="amber" dot>Not Configured</StatusBadge>
            )}
          </span>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600 select-none">
          <input
            type="checkbox"
            checked={showSampleData}
            onChange={(e) => setShowSampleData(e.target.checked)}
            className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
          />
          Show Sample Preview Leads ({sampleState.length})
        </label>
      </div>

      {recentNotice ? (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/90 px-4 py-3 text-xs font-medium text-emerald-900"
        >
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            {recentNotice}
          </span>
          <button
            type="button"
            onClick={() => setRecentNotice(null)}
            className="text-emerald-700 hover:text-emerald-950"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {databaseError ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
          <div>
            <p className="font-semibold">MongoDB Query Error</p>
            <p className="mt-0.5 text-rose-800">{databaseError}</p>
          </div>
        </div>
      ) : null}

      {/* 5 Required KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <KpiCard
          title="Total Leads"
          value={String(counts.All)}
          deltaLabel={
            showSampleData
              ? `${liveLeads.length} live · ${sampleState.length} sample`
              : "Live MongoDB records"
          }
          icon={Users}
          accent="blue"
        />
        <KpiCard
          title="Hot Leads"
          value={String(counts.Hot)}
          deltaLabel="Score 80–100 · Immediate action"
          icon={Flame}
          accent="purple"
        />
        <KpiCard
          title="Warm Leads"
          value={String(counts.Warm)}
          deltaLabel="Score 50–79 · Active discovery"
          icon={Sun}
          accent="indigo"
        />
        <KpiCard
          title="Cold Leads"
          value={String(counts.Cold)}
          deltaLabel="Score 0–49 · Nurture track"
          icon={Snowflake}
          accent="blue"
        />
        <KpiCard
          title="Requires Follow-Up"
          value={String(counts.FollowUp)}
          deltaLabel="Open action queue"
          icon={BellRing}
          accent="emerald"
        />
      </div>

      {/* Leads Table */}
      <SectionCard noPadding>
        <DataTableToolbar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder="Search lead, company, email, requirements..."
          activeFilter={activeFilter}
          onFilterChange={setActiveFilter}
          filterOptions={[
            { label: "All Leads", value: "All", count: counts.All },
            { label: "Hot", value: "Hot", count: counts.Hot },
            { label: "Warm", value: "Warm", count: counts.Warm },
            { label: "Cold", value: "Cold", count: counts.Cold },
            { label: "Needs Follow-Up", value: "FollowUp", count: counts.FollowUp },
          ]}
          totalVisible={filteredLeads.length}
          totalCount={combinedLeads.length}
          itemLabel="leads"
        />

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th scope="col" className="px-5 py-3.5">Lead &amp; Company</th>
                <th scope="col" className="px-4 py-3.5">Budget</th>
                <th scope="col" className="px-4 py-3.5">Priority</th>
                <th scope="col" className="px-4 py-3.5">AI Qualification</th>
                <th scope="col" className="px-4 py-3.5">Follow-Up Status</th>
                <th scope="col" className="px-4 py-3.5">Source</th>
                <th scope="col" className="px-5 py-3.5 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {filteredLeads.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-sm text-slate-500">
                    {combinedLeads.length === 0
                      ? "No live MongoDB leads yet. Click \"Add New Lead\" to run your n8n AI workflow, or enable Sample Preview Leads above."
                      : "No leads match your current search or filter."}
                  </td>
                </tr>
              ) : (
                filteredLeads.map((lead) => {
                  const TempIcon = TEMPERATURE_ICON[lead.temperature] ?? Snowflake;
                  const tempTone = LEAD_TEMPERATURE_TONE[lead.temperature] ?? "slate";
                  const followUpTone = FOLLOW_UP_TONE[lead.followUpStatus] ?? "slate";
                  const isLive = lead.dataSource === "live";

                  return (
                    <tr
                      key={lead.id}
                      onClick={() => setSelectedLeadId(lead.id)}
                      className="cursor-pointer align-top transition-colors hover:bg-slate-50/80"
                    >
                      <td className="px-5 py-4">
                        <div className="font-semibold text-slate-900">{lead.name}</div>
                        <div className="text-xs font-medium text-slate-500">
                          {lead.company}
                        </div>
                        {lead.email ? (
                          <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                            <Mail className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                            <span>{lead.email}</span>
                          </div>
                        ) : null}
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 font-semibold text-slate-900">
                        <div>{formatLeadBudget(lead.budget, lead.currency, lead.budgetDisplay)}</div>
                        {lead.currency ? (
                          <div className="mt-0.5 text-[11px] font-medium text-slate-400">
                            {lead.currency}
                          </div>
                        ) : null}
                      </td>
                      <td className="whitespace-nowrap px-4 py-4">
                        <StatusBadge tone={tempTone}>
                          <TempIcon className="h-3.5 w-3.5" aria-hidden="true" />
                          {lead.temperature}
                        </StatusBadge>
                      </td>
                      <td className="max-w-xs px-4 py-4">
                        <div className="flex items-center gap-2">
                          <Sparkles className="h-3.5 w-3.5 shrink-0 text-purple-600" aria-hidden="true" />
                          <span className="text-xs font-semibold text-slate-800">
                            Score {lead.qualificationScore}/100
                          </span>
                        </div>
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600">
                          {lead.reasoning || lead.aiQualificationResult}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-4">
                        <div className="flex flex-col items-start gap-1">
                          <StatusBadge tone={followUpTone} dot>
                            {lead.followUpStatus}
                          </StatusBadge>
                          {lead.replyAnalysis?.draftStatus === "Pending Approval" ? (
                            <span className="text-[11px] font-medium text-amber-700">
                              Draft Pending Approval
                            </span>
                          ) : lead.replyAnalysis?.draftStatus === "Approved & Sent" ? (
                            <span className="text-[11px] font-medium text-emerald-700">
                              Response Sent
                            </span>
                          ) : lead.emailStatus === "Sent" ? (
                            <span className="text-[11px] font-medium text-emerald-700">
                              Email Sent
                            </span>
                          ) : lead.emailStatus === "Failed" ? (
                            <span className="text-[11px] font-medium text-rose-600">
                              Email Failed
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-4">
                        <StatusBadge tone={isLive ? "emerald" : "slate"}>
                          {isLive ? "Live · MongoDB" : "Sample"}
                        </StatusBadge>
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedLeadId(lead.id);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-blue-300 hover:text-blue-700"
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          View
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </SectionCard>

      <AddLeadModal
        open={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onLeadCreated={handleLeadCreated}
      />

      <LeadDetailsDrawer
        lead={selectedLead}
        onClose={() => setSelectedLeadId(null)}
        onFollowUpUpdated={handleFollowUpUpdated}
      />
    </div>
  );
}
