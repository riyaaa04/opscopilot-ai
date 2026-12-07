"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  DollarSign,
  FileSpreadsheet,
  ShieldAlert,
} from "lucide-react";
import { StatusBadge } from "@/components/ui/badge";
import { SectionCard } from "@/components/ui/card";
import { DataTableToolbar } from "@/components/ui/data-table-toolbar";
import { KpiCard } from "@/components/ui/kpi-card";
import { PageHeader } from "@/components/ui/page-header";
import { INVOICE_STATUS_TONE } from "@/lib/badge-styles";
import { formatCurrencyPrecise, formatShortDate } from "@/lib/formatters";
import type { FinanceInvoice } from "@/types/operations";

interface FinanceViewProps {
  invoices: FinanceInvoice[];
}

export function FinanceView({ invoices }: FinanceViewProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("All");

  const duplicateInvoices = useMemo(
    () => invoices.filter((inv) => inv.isDuplicate),
    [invoices]
  );

  const counts = useMemo(() => {
    return {
      All: invoices.length,
      Duplicates: duplicateInvoices.length,
      Approved: invoices.filter(
        (inv) =>
          inv.approvalStatus === "Approved" || inv.approvalStatus === "Auto-Matched"
      ).length,
      Pending: invoices.filter((inv) => inv.approvalStatus === "Pending Review").length,
    };
  }, [invoices, duplicateInvoices.length]);

  const totalAmount = useMemo(
    () => invoices.reduce((sum, inv) => sum + inv.amount, 0),
    [invoices]
  );

  const filteredInvoices = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return invoices.filter((inv) => {
      const matchesFilter =
        statusFilter === "All"
          ? true
          : statusFilter === "Duplicates"
            ? inv.isDuplicate
            : statusFilter === "Approved"
              ? inv.approvalStatus === "Approved" || inv.approvalStatus === "Auto-Matched"
              : inv.approvalStatus === "Pending Review";

      const matchesQuery =
        !query ||
        inv.vendor.toLowerCase().includes(query) ||
        inv.invoiceNumber.toLowerCase().includes(query) ||
        inv.costCenter.toLowerCase().includes(query);

      return matchesFilter && matchesQuery;
    });
  }, [invoices, searchQuery, statusFilter]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Finance Automation"
        description="Automated AP invoice extraction, approval routing, and duplicate invoice detection."
        badge={
          <StatusBadge tone="indigo" dot>
            Sample Ledger ({invoices.length})
          </StatusBadge>
        }
      />

      {duplicateInvoices.length > 0 ? (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-rose-200 bg-rose-50/80 px-5 py-4 text-rose-950 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-rose-900">
                Duplicate Invoice Warning: {duplicateInvoices.length} flagged sample records
              </p>
              <p className="mt-0.5 text-xs text-rose-800">
                Automated duplicate guard detected matching invoice numbers or vendor PO totals. Review flagged entries before ERP payout approval.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setStatusFilter("Duplicates")}
            className="shrink-0 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100/70"
          >
            Inspect Flagged ({duplicateInvoices.length})
          </button>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Sample Invoices"
          value={String(invoices.length)}
          deltaLabel="Current review batch"
          icon={FileSpreadsheet}
          accent="blue"
        />
        <KpiCard
          title="Total Batch Amount"
          value={formatCurrencyPrecise(totalAmount)}
          deltaLabel="Across 8 cost centers"
          icon={DollarSign}
          accent="indigo"
        />
        <KpiCard
          title="Approved / Auto-Matched"
          value={String(counts.Approved)}
          deltaLabel="Ready for ERP export"
          icon={CheckCircle2}
          accent="emerald"
        />
        <KpiCard
          title="Duplicate Warnings"
          value={String(counts.Duplicates)}
          deltaLabel="Held for controller check"
          icon={ShieldAlert}
          accent="purple"
        />
      </div>

      <SectionCard noPadding>
        <DataTableToolbar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder="Search vendor, invoice #, cost center..."
          activeFilter={statusFilter}
          onFilterChange={setStatusFilter}
          filterOptions={[
            { label: "All Invoices", value: "All", count: counts.All },
            { label: "Duplicates Flagged", value: "Duplicates", count: counts.Duplicates },
            { label: "Approved", value: "Approved", count: counts.Approved },
            { label: "Pending Review", value: "Pending", count: counts.Pending },
          ]}
          totalVisible={filteredInvoices.length}
          totalCount={invoices.length}
          itemLabel="invoices"
        />

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th scope="col" className="px-5 py-3.5">Vendor</th>
                <th scope="col" className="px-4 py-3.5">Invoice Number</th>
                <th scope="col" className="px-4 py-3.5">Amount</th>
                <th scope="col" className="px-4 py-3.5">Date</th>
                <th scope="col" className="px-4 py-3.5">Approval Status</th>
                <th scope="col" className="px-5 py-3.5">Duplicate Invoice Warning</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {filteredInvoices.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-sm text-slate-500">
                    No sample invoices match your current search or filter.
                  </td>
                </tr>
              ) : (
                filteredInvoices.map((invoice) => (
                  <tr
                    key={invoice.id}
                    className={`align-top transition-colors ${
                      invoice.isDuplicate
                        ? "bg-rose-50/30 hover:bg-rose-50/60"
                        : "hover:bg-slate-50/70"
                    }`}
                  >
                    <td className="px-5 py-4">
                      <div className="font-semibold text-slate-900">{invoice.vendor}</div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        {invoice.vendorCategory} · {invoice.costCenter}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 font-mono text-xs font-semibold text-slate-800">
                      {invoice.invoiceNumber}
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 font-semibold text-slate-900">
                      {formatCurrencyPrecise(invoice.amount, invoice.currency)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 text-xs text-slate-600">
                      <div>Issued: {formatShortDate(invoice.date)}</div>
                      <div className="mt-0.5 text-slate-400">
                        Due: {formatShortDate(invoice.dueDate)}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-4">
                      <StatusBadge tone={INVOICE_STATUS_TONE[invoice.approvalStatus]} dot>
                        {invoice.approvalStatus}
                      </StatusBadge>
                    </td>
                    <td className="max-w-xs px-5 py-4">
                      {invoice.isDuplicate ? (
                        <div className="space-y-1">
                          <StatusBadge tone="rose">
                            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                            Duplicate Detected
                          </StatusBadge>
                          <p className="text-xs font-medium text-rose-800">
                            Match: {invoice.duplicateReference}
                          </p>
                          {invoice.duplicateReason ? (
                            <p className="text-xs leading-relaxed text-slate-600">
                              {invoice.duplicateReason}
                            </p>
                          ) : null}
                        </div>
                      ) : (
                        <StatusBadge tone="emerald">No duplicate</StatusBadge>
                      )}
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
