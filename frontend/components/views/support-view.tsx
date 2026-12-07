"use client";

import { useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Frown,
  LifeBuoy,
  Meh,
  Smile,
} from "lucide-react";
import { StatusBadge } from "@/components/ui/badge";
import { SectionCard } from "@/components/ui/card";
import { DataTableToolbar } from "@/components/ui/data-table-toolbar";
import { KpiCard } from "@/components/ui/kpi-card";
import { PageHeader } from "@/components/ui/page-header";
import {
  TICKET_PRIORITY_TONE,
  TICKET_RESOLUTION_TONE,
  TICKET_SENTIMENT_TONE,
} from "@/lib/badge-styles";
import { formatDateTime } from "@/lib/formatters";
import type { SupportTicket, TicketSentiment } from "@/types/operations";

interface SupportViewProps {
  tickets: SupportTicket[];
}

const SENTIMENT_ICON: Record<TicketSentiment, typeof Smile> = {
  Positive: Smile,
  Neutral: Meh,
  Negative: Frown,
  Urgent: AlertCircle,
};

export function SupportView({ tickets }: SupportViewProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [sentimentFilter, setSentimentFilter] = useState<string>("All");

  const counts = useMemo(() => {
    return {
      All: tickets.length,
      UrgentOrNegative: tickets.filter(
        (t) => t.sentiment === "Urgent" || t.sentiment === "Negative"
      ).length,
      Resolved: tickets.filter((t) => t.resolutionStatus === "Resolved").length,
      Escalated: tickets.filter((t) => t.resolutionStatus === "Escalated").length,
    };
  }, [tickets]);

  const avgResponseMinutes = useMemo(() => {
    if (tickets.length === 0) return 0;
    return Math.round(
      tickets.reduce((sum, t) => sum + t.responseTimeMinutes, 0) / tickets.length
    );
  }, [tickets]);

  const filteredTickets = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return tickets.filter((ticket) => {
      const matchesFilter =
        sentimentFilter === "All"
          ? true
          : sentimentFilter === "Attention"
            ? ticket.sentiment === "Urgent" || ticket.sentiment === "Negative"
            : ticket.sentiment === sentimentFilter;

      const matchesQuery =
        !query ||
        ticket.ticketCode.toLowerCase().includes(query) ||
        ticket.customerName.toLowerCase().includes(query) ||
        ticket.customerCompany.toLowerCase().includes(query) ||
        ticket.subject.toLowerCase().includes(query) ||
        ticket.assignedDepartment.toLowerCase().includes(query);

      return matchesFilter && matchesQuery;
    });
  }, [tickets, searchQuery, sentimentFilter]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customer Support"
        description="Automated complaint triage, sentiment analysis, priority classification, and department routing."
        badge={
          <StatusBadge tone="purple" dot>
            Sample Tickets ({tickets.length})
          </StatusBadge>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Sample Support Queue"
          value={String(tickets.length)}
          deltaLabel="Multi-channel intake"
          icon={LifeBuoy}
          accent="purple"
        />
        <KpiCard
          title="Negative / Urgent"
          value={String(counts.UrgentOrNegative)}
          deltaLabel="Prioritized by sentiment"
          icon={AlertCircle}
          accent="blue"
        />
        <KpiCard
          title="Resolved Cases"
          value={String(counts.Resolved)}
          deltaLabel={`${counts.Escalated} escalated to engineering`}
          icon={CheckCircle2}
          accent="emerald"
        />
        <KpiCard
          title="Avg Triage Speed"
          value={`${avgResponseMinutes} min`}
          deltaLabel="Sample first-response time"
          icon={Clock}
          accent="indigo"
        />
      </div>

      <SectionCard noPadding>
        <DataTableToolbar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder="Search ticket, customer, department..."
          activeFilter={sentimentFilter}
          onFilterChange={setSentimentFilter}
          filterOptions={[
            { label: "All Tickets", value: "All", count: counts.All },
            { label: "Urgent / Negative", value: "Attention", count: counts.UrgentOrNegative },
            { label: "Neutral", value: "Neutral" },
            { label: "Positive", value: "Positive" },
          ]}
          totalVisible={filteredTickets.length}
          totalCount={tickets.length}
          itemLabel="tickets"
        />

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th scope="col" className="px-5 py-3.5">Customer Complaint</th>
                <th scope="col" className="px-4 py-3.5">Sentiment</th>
                <th scope="col" className="px-4 py-3.5">Priority</th>
                <th scope="col" className="px-4 py-3.5">Assigned Department</th>
                <th scope="col" className="px-5 py-3.5">Resolution Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {filteredTickets.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-sm text-slate-500">
                    No sample support tickets match your current search or filter.
                  </td>
                </tr>
              ) : (
                filteredTickets.map((ticket) => {
                  const SentimentIcon = SENTIMENT_ICON[ticket.sentiment];
                  return (
                    <tr
                      key={ticket.id}
                      className="align-top transition-colors hover:bg-slate-50/70"
                    >
                      <td className="max-w-md px-5 py-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-blue-600">
                            {ticket.ticketCode}
                          </span>
                          <span className="text-xs font-medium text-slate-500">
                            {ticket.customerName} · {ticket.customerCompany}
                          </span>
                        </div>
                        <p className="mt-1 font-semibold text-slate-900">
                          {ticket.subject}
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-slate-600">
                          {ticket.complaintSummary}
                        </p>
                        <p className="mt-1.5 text-[11px] text-slate-400">
                          Logged {formatDateTime(ticket.createdAt)} · First triage in{" "}
                          {ticket.responseTimeMinutes}m
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-4">
                        <StatusBadge tone={TICKET_SENTIMENT_TONE[ticket.sentiment]}>
                          <SentimentIcon className="h-3.5 w-3.5" aria-hidden="true" />
                          {ticket.sentiment}
                        </StatusBadge>
                      </td>
                      <td className="whitespace-nowrap px-4 py-4">
                        <StatusBadge tone={TICKET_PRIORITY_TONE[ticket.priority]}>
                          {ticket.priority}
                        </StatusBadge>
                      </td>
                      <td className="whitespace-nowrap px-4 py-4">
                        <span className="inline-flex items-center rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-800">
                          {ticket.assignedDepartment}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-5 py-4">
                        <StatusBadge tone={TICKET_RESOLUTION_TONE[ticket.resolutionStatus]} dot>
                          {ticket.resolutionStatus}
                        </StatusBadge>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}
