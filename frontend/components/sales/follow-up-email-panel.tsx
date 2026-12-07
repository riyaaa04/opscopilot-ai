"use client";

import { useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Loader2,
  MailCheck,
  Send,
} from "lucide-react";
import { StatusBadge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/formatters";
import type { SalesLead } from "@/types/operations";

interface FollowUpEmailPanelProps {
  lead: SalesLead;
  onLeadUpdated: (updatedLead: SalesLead) => void;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const OBJECT_ID_PATTERN = /^[a-f0-9]{24}$/i;

function parseGeneratedEmailDraft(lead: SalesLead): {
  subject: string;
  message: string;
} {
  const raw = (lead.generatedReply ?? "").trim();
  const fallbackSubject =
    lead.lastEmailSubject?.trim() ||
    (lead.requirements
      ? `Follow-up: ${lead.requirements} (${lead.company})`
      : `Follow-up regarding your ${lead.company} enquiry`);

  if (!raw) {
    return {
      subject: fallbackSubject,
      message: "",
    };
  }

  const lines = raw.split(/\r?\n/);
  const firstLine = lines[0]?.trim() ?? "";
  const subjectMatch = firstLine.match(/^subject:\s*(.+)$/i);

  if (subjectMatch && subjectMatch[1]) {
    const body = lines.slice(1).join("\n").replace(/^\s+/, "");
    return {
      subject: subjectMatch[1].trim(),
      message: body,
    };
  }

  return {
    subject: fallbackSubject,
    message: raw,
  };
}

export function FollowUpEmailPanel({
  lead,
  onLeadUpdated,
}: FollowUpEmailPanelProps) {
  const initialDraft = parseGeneratedEmailDraft(lead);

  const [subject, setSubject] = useState(initialDraft.subject);
  const [message, setMessage] = useState(initialDraft.message);
  const [copiedReply, setCopiedReply] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  const isLiveMongoLead =
    lead.dataSource === "live" && OBJECT_ID_PATTERN.test(lead.id);
  const storedEmail = lead.email.trim();
  const hasValidStoredEmail = EMAIL_PATTERN.test(storedEmail);
  const canSendLeadEmail = isLiveMongoLead && hasValidStoredEmail;

  const isAlreadySent = lead.emailStatus === "Sent";

  async function handleCopyReply() {
    if (!lead.generatedReply) return;
    try {
      await navigator.clipboard.writeText(lead.generatedReply);
      setCopiedReply(true);
      setTimeout(() => setCopiedReply(false), 2000);
    } catch {
      setSendError("Clipboard access was blocked by the browser.");
    }
  }

  function handleRequestSend() {
    setSendError(null);
    if (!canSendLeadEmail) {
      return;
    }
    if (!subject.trim()) {
      setSendError("Please enter an email subject before sending.");
      return;
    }
    if (!message.trim()) {
      setSendError("Please enter an email message body before sending.");
      return;
    }
    setConfirmOpen(true);
  }

  async function handleConfirmSend() {
    if (isSending || !canSendLeadEmail) return;
    setSendError(null);
    setIsSending(true);

    try {
      const response = await fetch(
        `/api/sales/leads/${encodeURIComponent(lead.id)}/send-followup`,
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
        gmailMessageId?: string;
        gmailThreadId?: string;
        emailSentAt?: string;
        error?: string;
      };

      if (!response.ok || !data.lead) {
        throw new Error(
          data.error || `Failed to send follow-up email (HTTP ${response.status}).`
        );
      }

      setConfirmOpen(false);
      onLeadUpdated(data.lead);
    } catch (error) {
      setConfirmOpen(false);
      setSendError(
        error instanceof Error
          ? error.message
          : "Unexpected error while sending follow-up email."
      );
    } finally {
      setIsSending(false);
    }
  }

  return (
    <div className="space-y-3.5 rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900">
            <MailCheck className="h-4 w-4 text-blue-600" aria-hidden="true" />
            Generated Follow-Up Reply
          </span>
          {lead.emailStatus === "Sent" ? (
            <StatusBadge tone="emerald" dot>
              Sent
            </StatusBadge>
          ) : lead.emailStatus === "Failed" ? (
            <StatusBadge tone="rose" dot>
              Send Failed
            </StatusBadge>
          ) : (
            <StatusBadge tone="slate">Not Sent</StatusBadge>
          )}
        </div>

        <button
          type="button"
          onClick={handleCopyReply}
          disabled={!lead.generatedReply}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
        >
          {copiedReply ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
              Copied
            </>
          ) : (
            <>
              <ClipboardCopy className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              Copy Reply
            </>
          )}
        </button>
      </div>

      {/* Sent Confirmation Audit Card */}
      {isAlreadySent ? (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50/80 px-3.5 py-2.5 text-xs text-emerald-950"
        >
          <div className="flex items-center gap-2 font-semibold text-emerald-900">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            <span>Follow-up email sent via Gmail</span>
          </div>
          <div className="mt-1.5 space-y-0.5 text-[11px] text-emerald-800">
            {lead.emailSentAt ? (
              <p>
                <span className="font-medium">Sent at:</span>{" "}
                {formatDateTime(lead.emailSentAt)}
              </p>
            ) : null}
            {lead.gmailMessageId ? (
              <p className="break-all">
                <span className="font-medium">Gmail Message ID:</span>{" "}
                <code className="rounded bg-emerald-100/80 px-1 py-0.5 font-mono text-[10px]">
                  {lead.gmailMessageId}
                </code>
              </p>
            ) : null}
            {lead.gmailThreadId ? (
              <p className="break-all">
                <span className="font-medium">Gmail Thread ID:</span>{" "}
                <code className="rounded bg-emerald-100/80 px-1 py-0.5 font-mono text-[10px]">
                  {lead.gmailThreadId}
                </code>
              </p>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Customer Reply Detected Card */}
      {lead.followUpStatus === "Replied" || lead.repliedAt ? (
        <div
          role="status"
          className="rounded-lg border border-purple-200 bg-purple-50/80 px-3.5 py-2.5 text-xs text-purple-950"
        >
          <div className="flex items-center gap-2 font-semibold text-purple-900">
            <MailCheck className="h-4 w-4 shrink-0 text-purple-600" aria-hidden="true" />
            <span>Customer reply detected</span>
          </div>
          <div className="mt-1.5 space-y-1 text-[11px] text-purple-900">
            {lead.repliedAt ? (
              <p>
                <span className="font-medium">Replied at:</span>{" "}
                {formatDateTime(lead.repliedAt)}
              </p>
            ) : null}
            {lead.lastReplyFrom ? (
              <p className="break-all">
                <span className="font-medium">From:</span> {lead.lastReplyFrom}
              </p>
            ) : null}
            {lead.lastReplySnippet ? (
              <p className="rounded bg-white/80 p-2 text-purple-950 ring-1 ring-purple-200/70">
                {lead.lastReplySnippet}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Failure Notice */}
      {sendError || (lead.emailStatus === "Failed" && lead.lastEmailError && !sendError) ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
          <span>{sendError || lead.lastEmailError}</span>
        </div>
      ) : null}

      {/* Sample / Invalid Lead Notice */}
      {!canSendLeadEmail ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50/80 px-3 py-2 text-[11px] text-amber-900">
          {!isLiveMongoLead
            ? "Email sending is disabled for Sample preview leads (no real MongoDB record ID)."
            : "Email sending is disabled because this lead does not have a valid stored email address."}
        </div>
      ) : null}

      {/* Editable Email Preview */}
      <div className="space-y-3">
        <div>
          <label
            htmlFor={`followup-to-${lead.id}`}
            className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
          >
            To
          </label>
          <input
            id={`followup-to-${lead.id}`}
            type="email"
            value={storedEmail || "No stored email"}
            readOnly
            className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor={`followup-subject-${lead.id}`}
            className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
          >
            Subject
          </label>
          <input
            id={`followup-subject-${lead.id}`}
            type="text"
            value={subject}
            disabled={isSending}
            onChange={(e) => {
              setSubject(e.target.value);
              if (sendError) setSendError(null);
            }}
            placeholder="Enter email subject..."
            className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-50"
          />
        </div>

        <div>
          <label
            htmlFor={`followup-message-${lead.id}`}
            className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400"
          >
            Message Preview
          </label>
          <textarea
            id={`followup-message-${lead.id}`}
            rows={7}
            value={message}
            disabled={isSending}
            onChange={(e) => {
              setMessage(e.target.value);
              if (sendError) setSendError(null);
            }}
            placeholder="No reply template available for this record."
            className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs leading-relaxed text-slate-700 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-50"
          />
        </div>
      </div>

      {/* Confirmation Box or Primary Send Button */}
      {confirmOpen ? (
        <div className="space-y-3 rounded-lg border border-blue-200 bg-blue-50/70 p-3.5">
          <div className="text-xs text-slate-800">
            <p className="font-semibold text-slate-950">
              Confirm sending real follow-up email?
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
                  Sending via Gmail...
                </>
              ) : (
                <>
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  Confirm &amp; Send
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
            Review and edit the draft above before dispatching via Gmail.
          </p>
          <button
            type="button"
            disabled={!canSendLeadEmail || isSending}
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
                {isAlreadySent ? "Send Follow-up Again" : "Send Follow-up Email"}
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
