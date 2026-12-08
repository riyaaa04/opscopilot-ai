"use client";

import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  MailCheck,
  Send,
  Sparkles,
} from "lucide-react";
import { StatusBadge, type BadgeTone } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/formatters";
import type { SalesLead } from "@/types/operations";

interface ReplyAnalysisPanelProps {
  lead: SalesLead;
  onLeadUpdated: (updatedLead: SalesLead) => void;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const OBJECT_ID_PATTERN = /^[a-f0-9]{24}$/i;

function getSentimentTone(sentiment: string): BadgeTone {
  const normalized = sentiment.trim().toLowerCase();
  if (normalized.includes("positive") || normalized.includes("enthusiastic")) {
    return "emerald";
  }
  if (normalized.includes("negative") || normalized.includes("frustrated")) {
    return "rose";
  }
  if (normalized.includes("urgent") || normalized.includes("skeptical")) {
    return "amber";
  }
  return "slate";
}

function getBuyingIntentTone(buyingIntent: string): BadgeTone {
  const normalized = buyingIntent.trim().toLowerCase();
  if (normalized.includes("high") || normalized.includes("strong")) {
    return "purple";
  }
  if (normalized.includes("medium") || normalized.includes("moderate")) {
    return "blue";
  }
  if (normalized.includes("low") || normalized.includes("none")) {
    return "slate";
  }
  return "indigo";
}

export function ReplyAnalysisPanel({
  lead,
  onLeadUpdated,
}: ReplyAnalysisPanelProps) {
  const analysis = lead.replyAnalysis;

  const [subject, setSubject] = useState(analysis?.responseSubject ?? "");
  const [message, setMessage] = useState(analysis?.responseBody ?? "");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  if (!analysis) {
    return null;
  }

  const isLiveMongoLead =
    lead.dataSource === "live" && OBJECT_ID_PATTERN.test(lead.id);
  const storedEmail = (lead.email ?? "").trim();
  const hasValidStoredEmail = EMAIL_PATTERN.test(storedEmail);
  const canSendResponse = isLiveMongoLead && hasValidStoredEmail;
  const isApprovedAndSent = analysis.draftStatus === "Approved & Sent";

  function handleRequestSend() {
    setSendError(null);
    if (!canSendResponse) return;
    if (!subject.trim()) {
      setSendError("Please enter a response subject before sending.");
      return;
    }
    if (!message.trim()) {
      setSendError("Please enter a response message body before sending.");
      return;
    }
    setConfirmOpen(true);
  }

  async function handleConfirmSend() {
    if (isSending || !canSendResponse) return;
    setSendError(null);
    setIsSending(true);

    try {
      const response = await fetch(
        `/api/sales/leads/${encodeURIComponent(lead.id)}/send-reply`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            to: storedEmail,
            subject: subject.trim(),
            message: message.trim(),
          }),
        }
      );

      const data = (await response.json().catch(() => ({}))) as {
        lead?: SalesLead;
        error?: string;
      };

      if (!response.ok || !data.lead) {
        throw new Error(
          data.error || `Failed to send response email (HTTP ${response.status}).`
        );
      }

      setConfirmOpen(false);
      onLeadUpdated(data.lead);
    } catch (error) {
      setConfirmOpen(false);
      setSendError(
        error instanceof Error
          ? error.message
          : "Unexpected error while sending response email."
      );
    } finally {
      setIsSending(false);
    }
  }

  return (
    <div className="space-y-4 rounded-xl border border-purple-200/80 bg-gradient-to-br from-purple-50/50 via-white to-blue-50/40 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900">
          <Sparkles className="h-4 w-4 text-purple-600" aria-hidden="true" />
          Incoming Reply AI Analysis &amp; Response Draft
        </span>
        {analysis.draftStatus === "Approved & Sent" ? (
          <StatusBadge tone="emerald" dot>
            Approved &amp; Sent
          </StatusBadge>
        ) : analysis.draftStatus === "Failed" ? (
          <StatusBadge tone="rose" dot>
            Send Failed
          </StatusBadge>
        ) : (
          <StatusBadge tone="amber" dot>
            Pending Approval
          </StatusBadge>
        )}
      </div>

      {/* Classification Pills */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <StatusBadge tone="blue">Intent: {analysis.intent}</StatusBadge>
        <StatusBadge tone={getSentimentTone(analysis.sentiment)}>
          Sentiment: {analysis.sentiment}
        </StatusBadge>
        <StatusBadge tone={getBuyingIntentTone(analysis.buyingIntent)}>
          Buying Intent: {analysis.buyingIntent}
        </StatusBadge>
      </div>

      {/* Explanation & Recommended Action */}
      <div className="space-y-3 rounded-lg border border-slate-200/80 bg-white/90 p-3.5">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Intent Explanation
          </p>
          <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-slate-700">
            {analysis.intentExplanation}
          </p>
        </div>

        <div className="border-t border-slate-100 pt-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Recommended Action
          </p>
          <p className="mt-1 whitespace-pre-line text-xs font-medium leading-relaxed text-slate-900">
            {analysis.recommendedAction}
          </p>
        </div>

        {analysis.analyzedAt ? (
          <p className="border-t border-slate-100 pt-2 text-[11px] text-slate-400">
            Analyzed {formatDateTime(analysis.analyzedAt)}
          </p>
        ) : null}
      </div>

      {/* Approved & Sent Confirmation Card */}
      {isApprovedAndSent ? (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50/85 px-3.5 py-2.5 text-xs text-emerald-950"
        >
          <div className="flex items-center gap-2 font-semibold text-emerald-900">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            <span>Approved response sent via Gmail</span>
          </div>
          <div className="mt-1.5 space-y-0.5 text-[11px] text-emerald-800">
            {analysis.responseSentAt ? (
              <p>
                <span className="font-medium">Sent at:</span>{" "}
                {formatDateTime(analysis.responseSentAt)}
              </p>
            ) : null}
            {analysis.responseGmailMessageId ? (
              <p className="break-all">
                <span className="font-medium">Response Gmail Message ID:</span>{" "}
                <code className="rounded bg-emerald-100/80 px-1 py-0.5 font-mono text-[10px]">
                  {analysis.responseGmailMessageId}
                </code>
              </p>
            ) : null}
            {analysis.responseGmailThreadId ? (
              <p className="break-all">
                <span className="font-medium">Response Gmail Thread ID:</span>{" "}
                <code className="rounded bg-emerald-100/80 px-1 py-0.5 font-mono text-[10px]">
                  {analysis.responseGmailThreadId}
                </code>
              </p>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Failure Notice */}
      {sendError || (analysis.draftStatus === "Failed" && analysis.responseError && !sendError) ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
          <span>{sendError || analysis.responseError}</span>
        </div>
      ) : null}

      {/* Editable Response Draft */}
      <div className="space-y-3 rounded-lg border border-slate-200/80 bg-white p-3.5">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
          <MailCheck className="h-4 w-4 text-purple-600" aria-hidden="true" />
          Editable AI Response Draft
        </div>

        <div>
          <label
            htmlFor={`reply-to-${lead.id}`}
            className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
          >
            To
          </label>
          <input
            id={`reply-to-${lead.id}`}
            type="email"
            value={storedEmail || "No stored email"}
            readOnly
            className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor={`reply-subject-${lead.id}`}
            className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
          >
            Response Subject
          </label>
          <input
            id={`reply-subject-${lead.id}`}
            type="text"
            value={subject}
            disabled={isSending}
            onChange={(e) => {
              setSubject(e.target.value);
              if (sendError) setSendError(null);
            }}
            placeholder="Enter response subject..."
            className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-500/20 disabled:bg-slate-50"
          />
        </div>

        <div>
          <label
            htmlFor={`reply-body-${lead.id}`}
            className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
          >
            Response Body
          </label>
          <textarea
            id={`reply-body-${lead.id}`}
            rows={7}
            value={message}
            disabled={isSending}
            onChange={(e) => {
              setMessage(e.target.value);
              if (sendError) setSendError(null);
            }}
            placeholder="Enter response body..."
            className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs leading-relaxed text-slate-700 placeholder:text-slate-400 focus:border-purple-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20 disabled:bg-slate-50"
          />
        </div>

        {/* Manual Approval Confirmation */}
        {confirmOpen ? (
          <div className="space-y-3 rounded-lg border border-purple-200 bg-purple-50/70 p-3.5">
            <div className="text-xs text-slate-800">
              <p className="font-semibold text-slate-950">
                Confirm approval &amp; send response email?
              </p>
              <p className="mt-1 text-[11px] text-slate-600">
                Recipient: <strong className="text-slate-900">{storedEmail}</strong>
                <br />
                Subject: <strong className="text-slate-900">{subject.trim()}</strong>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isSending}
                onClick={handleConfirmSend}
                className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-purple-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {isSending ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    Sending response via Gmail...
                  </>
                ) : (
                  <>
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    Confirm &amp; Send Response
                  </>
                )}
              </button>
              <button
                type="button"
                disabled={isSending}
                onClick={() => setConfirmOpen(false)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <p className="text-[11px] text-slate-500">
              Manual approval required before sending via Gmail.
            </p>
            <button
              type="button"
              disabled={!canSendResponse || isSending}
              onClick={handleRequestSend}
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-purple-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSending ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  Sending...
                </>
              ) : (
                <>
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  {isApprovedAndSent ? "Send Response Again" : "Send Response"}
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
