"use client";

import { useState, type FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Info,
  Loader2,
  Sparkles,
  Webhook,
  X,
} from "lucide-react";
import {
  isSalesWebhookConfigured,
  qualifyLeadWithN8n,
  SalesWebhookError,
} from "@/lib/sales/n8n-client";
import { LEAD_SCORING_RUBRIC, PRIORITY_SCORE_BANDS } from "@/lib/sales/scoring-rubric";
import type {
  LeadCurrency,
  LeadSubmissionInput,
  N8nLeadQualificationResponse,
  SalesLead,
} from "@/types/operations";

interface AddLeadModalProps {
  open: boolean;
  onClose: () => void;
  onLeadCreated: (lead: SalesLead) => void;
}

const INITIAL_FORM: LeadSubmissionInput = {
  customerName: "",
  email: "",
  company: "",
  budget: "",
  currency: "INR",
  productInterested: "",
  enquiryMessage: "",
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AddLeadModal({ open, onClose, onLeadCreated }: AddLeadModalProps) {
  const [form, setForm] = useState<LeadSubmissionInput>(INITIAL_FORM);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof LeadSubmissionInput, string>>>({});
  const [submitStage, setSubmitStage] = useState<"idle" | "qualifying" | "saving">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [partialAnalysis, setPartialAnalysis] = useState<N8nLeadQualificationResponse | null>(null);
  const [showRubric, setShowRubric] = useState(false);

  const webhookConfigured = isSalesWebhookConfigured();
  const isSubmitting = submitStage !== "idle";

  if (!open) return null;

  function validateForm(): boolean {
    const errors: Partial<Record<keyof LeadSubmissionInput, string>> = {};

    if (!form.customerName.trim()) {
      errors.customerName = "Customer name is required.";
    }
    if (!EMAIL_REGEX.test(form.email.trim())) {
      errors.email = "Enter a valid business email address.";
    }
    if (!form.company.trim()) {
      errors.company = "Company name is required.";
    }
    const numericBudget = Number(form.budget.trim());
    if (!form.budget.trim() || !Number.isFinite(numericBudget) || numericBudget <= 0) {
      errors.budget = "Enter a valid numeric budget amount greater than 0.";
    }
    if (!form.productInterested.trim()) {
      errors.productInterested = "Specify the product or service of interest.";
    }
    if (form.enquiryMessage.trim().length < 10) {
      errors.enquiryMessage = "Please enter at least 10 characters describing the enquiry.";
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  function handleFieldChange<K extends keyof LeadSubmissionInput>(
    field: K,
    value: string
  ) {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    }
    if (errorMessage) {
      setErrorMessage(null);
    }
  }

  function handleResetAndClose() {
    if (isSubmitting) return;
    setForm(INITIAL_FORM);
    setFieldErrors({});
    setErrorMessage(null);
    setPartialAnalysis(null);
    onClose();
  }

  async function persistLeadToDatabase(
    qualification: N8nLeadQualificationResponse,
    enquiryMessage: string
  ): Promise<SalesLead> {
    const response = await fetch("/api/sales/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...qualification,
        currency: qualification.currency || form.currency,
        enquiryMessage,
      }),
    });

    const data = (await response.json().catch(() => ({}))) as {
      lead?: SalesLead;
      error?: string;
    };

    if (!response.ok || !data.lead) {
      throw new Error(
        data.error || `Failed to save qualified lead to MongoDB (HTTP ${response.status}).`
      );
    }

    return data.lead;
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setErrorMessage(null);
    setPartialAnalysis(null);

    if (!validateForm()) {
      return;
    }

    setSubmitStage("qualifying");
    let qualification: N8nLeadQualificationResponse;

    try {
      qualification = await qualifyLeadWithN8n(form);
    } catch (error) {
      setSubmitStage("idle");
      if (error instanceof SalesWebhookError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage("Unexpected error while calling the n8n AI workflow.");
      }
      return;
    }

    setSubmitStage("saving");
    try {
      const savedLead = await persistLeadToDatabase(qualification, form.enquiryMessage);
      setSubmitStage("idle");
      setForm(INITIAL_FORM);
      setFieldErrors({});
      setPartialAnalysis(null);
      onLeadCreated(savedLead);
      onClose();
    } catch (error) {
      setSubmitStage("idle");
      setPartialAnalysis(qualification);
      setErrorMessage(
        error instanceof Error
          ? `AI qualification succeeded, but MongoDB persistence failed: ${error.message}`
          : "AI qualification succeeded, but MongoDB persistence failed."
      );
    }
  }

  async function handleRetryDatabaseSave() {
    if (!partialAnalysis || isSubmitting) return;
    setErrorMessage(null);
    setSubmitStage("saving");
    try {
      const savedLead = await persistLeadToDatabase(partialAnalysis, form.enquiryMessage);
      setSubmitStage("idle");
      setForm(INITIAL_FORM);
      setPartialAnalysis(null);
      onLeadCreated(savedLead);
      onClose();
    } catch (error) {
      setSubmitStage("idle");
      setErrorMessage(
        error instanceof Error ? error.message : "Failed to save qualified lead to MongoDB."
      );
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-lead-modal-title"
    >
      <div
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
        onClick={handleResetAndClose}
      />

      <div className="relative z-10 flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 bg-slate-50/70 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-purple-600 text-white shadow-sm">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="add-lead-modal-title"
                className="text-base font-semibold text-slate-950"
              >
                Add &amp; Qualify New Lead
              </h2>
              <p className="text-xs text-slate-500">
                Submits directly to your configured n8n AI workflow and saves qualified results to MongoDB.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleResetAndClose}
            disabled={isSubmitting}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 disabled:opacity-50"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <form onSubmit={handleSubmit} className="flex-1 space-y-5 overflow-y-auto px-6 py-5" noValidate>
          {/* Webhook readiness notice */}
          <div
            className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs ${
              webhookConfigured
                ? "border-blue-200 bg-blue-50/70 text-blue-900"
                : "border-amber-200 bg-amber-50/80 text-amber-900"
            }`}
          >
            <Webhook className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              {webhookConfigured ? (
                <p>
                  <strong className="font-semibold">n8n Sales Webhook connected:</strong>{" "}
                  Lead submission will invoke your live qualification pipeline.
                </p>
              ) : (
                <p>
                  <strong className="font-semibold">n8n webhook not configured:</strong>{" "}
                  Set <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-[11px]">NEXT_PUBLIC_N8N_SALES_WEBHOOK_URL</code> in{" "}
                  <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-[11px]">.env.local</code> before submitting. AI qualification will not be simulated.
                </p>
              )}
            </div>
          </div>

          {errorMessage ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs text-rose-900"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
              <div className="flex-1 space-y-2">
                <p className="font-medium leading-relaxed">{errorMessage}</p>
                {partialAnalysis ? (
                  <div className="rounded-lg border border-rose-200 bg-white p-3 text-slate-700">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">
                        AI Result Received: {partialAnalysis.priority} ({partialAnalysis.leadScore}/100)
                      </span>
                      <button
                        type="button"
                        onClick={handleRetryDatabaseSave}
                        className="rounded-md bg-blue-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-blue-700"
                      >
                        Retry Save to MongoDB
                      </button>
                    </div>
                    <p className="mt-1 text-slate-600">{partialAnalysis.reasoning}</p>
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="lead-customer-name" className="block text-xs font-semibold text-slate-700">
                Customer Name <span className="text-rose-500">*</span>
              </label>
              <input
                id="lead-customer-name"
                type="text"
                value={form.customerName}
                onChange={(e) => handleFieldChange("customerName", e.target.value)}
                placeholder="e.g. Jordan Taylor"
                disabled={isSubmitting}
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-50"
              />
              {fieldErrors.customerName ? (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.customerName}</p>
              ) : null}
            </div>

            <div>
              <label htmlFor="lead-email" className="block text-xs font-semibold text-slate-700">
                Email <span className="text-rose-500">*</span>
              </label>
              <input
                id="lead-email"
                type="email"
                value={form.email}
                onChange={(e) => handleFieldChange("email", e.target.value)}
                placeholder="jordan@acmelogistics.com"
                disabled={isSubmitting}
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-50"
              />
              {fieldErrors.email ? (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.email}</p>
              ) : null}
            </div>

            <div>
              <label htmlFor="lead-company" className="block text-xs font-semibold text-slate-700">
                Company Name <span className="text-rose-500">*</span>
              </label>
              <input
                id="lead-company"
                type="text"
                value={form.company}
                onChange={(e) => handleFieldChange("company", e.target.value)}
                placeholder="e.g. Acme Logistics"
                disabled={isSubmitting}
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-50"
              />
              {fieldErrors.company ? (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.company}</p>
              ) : null}
            </div>

            <div>
              <label htmlFor="lead-budget" className="block text-xs font-semibold text-slate-700">
                Budget Amount &amp; Currency <span className="text-rose-500">*</span>
              </label>
              <div className="mt-1.5 flex gap-2">
                <select
                  id="lead-currency"
                  aria-label="Budget currency"
                  value={form.currency}
                  onChange={(e) => handleFieldChange("currency", e.target.value as LeadCurrency)}
                  disabled={isSubmitting}
                  className="w-28 shrink-0 rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-2 text-sm font-medium text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-50"
                >
                  <option value="INR">INR (₹)</option>
                  <option value="USD">USD ($)</option>
                </select>
                <input
                  id="lead-budget"
                  type="number"
                  min="1"
                  step="any"
                  inputMode="decimal"
                  value={form.budget}
                  onChange={(e) => handleFieldChange("budget", e.target.value)}
                  placeholder={form.currency === "INR" ? "e.g. 500000" : "e.g. 50000"}
                  disabled={isSubmitting}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-50"
                />
              </div>
              {fieldErrors.budget ? (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.budget}</p>
              ) : null}
            </div>
          </div>

          <div>
            <label htmlFor="lead-product" className="block text-xs font-semibold text-slate-700">
              Product or Service Interested In <span className="text-rose-500">*</span>
            </label>
            <input
              id="lead-product"
              type="text"
              value={form.productInterested}
              onChange={(e) => handleFieldChange("productInterested", e.target.value)}
              placeholder="e.g. Enterprise AI Sales & Invoice Automation Suite"
              disabled={isSubmitting}
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-50"
            />
            {fieldErrors.productInterested ? (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.productInterested}</p>
            ) : null}
          </div>

          <div>
            <label htmlFor="lead-enquiry" className="block text-xs font-semibold text-slate-700">
              Customer Enquiry / Message <span className="text-rose-500">*</span>
            </label>
            <textarea
              id="lead-enquiry"
              rows={3}
              value={form.enquiryMessage}
              onChange={(e) => handleFieldChange("enquiryMessage", e.target.value)}
              placeholder="Describe timeline, pain points, integrations needed, or stakeholder context..."
              disabled={isSubmitting}
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-50"
            />
            {fieldErrors.enquiryMessage ? (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.enquiryMessage}</p>
            ) : null}
          </div>

          {/* Transparent scoring rubric */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5">
            <button
              type="button"
              onClick={() => setShowRubric((prev) => !prev)}
              className="flex w-full items-center justify-between text-left text-xs font-semibold text-slate-700 hover:text-slate-950"
            >
              <span className="inline-flex items-center gap-1.5">
                <Info className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                Transparent AI Scoring Rubric (100-Point Scale)
              </span>
              <span className="text-blue-600">{showRubric ? "Hide" : "View Rules"}</span>
            </button>

            {showRubric ? (
              <div className="mt-3 space-y-2 border-t border-slate-200/80 pt-3 text-xs text-slate-600">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {LEAD_SCORING_RUBRIC.map((dim) => (
                    <div key={dim.key} className="rounded-lg bg-white p-2.5 ring-1 ring-slate-200/70">
                      <p className="font-semibold text-slate-900">
                        {dim.label} ({dim.maxPoints} pts)
                      </p>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
                        {dim.criteria}
                      </p>
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2 pt-1 text-[11px]">
                  {Object.entries(PRIORITY_SCORE_BANDS).map(([tier, band]) => (
                    <span
                      key={tier}
                      className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-1 ring-1 ring-slate-200"
                    >
                      <CheckCircle2 className="h-3 w-3 text-purple-600" aria-hidden="true" />
                      <strong>{tier}:</strong> {band.min}–{band.max} ({band.sla})
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
          </div>

          {/* Modal Footer */}
          <div className="flex flex-col-reverse gap-2.5 border-t border-slate-200 pt-4 sm:flex-row sm:items-center sm:justify-end">
            <button
              type="button"
              onClick={handleResetAndClose}
              disabled={isSubmitting}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-blue-600 to-purple-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  {submitStage === "qualifying"
                    ? "Analyzing via n8n AI workflow..."
                    : "Saving qualified lead to MongoDB..."}
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Submit &amp; Qualify Lead
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
