import { ObjectId } from "mongodb";
import { NextResponse } from "next/server";
import { isMongoConfigured } from "@/lib/db/mongodb";
import {
  findStoredSalesLeadById,
  recordStoredFollowUpEmailFailed,
  recordStoredFollowUpEmailSent,
} from "@/lib/db/sales-leads-repository";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const WRAPPER_KEYS = ["data", "output", "json", "result", "response", "gmail"] as const;
const MAX_EXTRACT_DEPTH = 5;

function getFollowUpWebhookUrl(): string {
  return (process.env.N8N_SALES_FOLLOWUP_WEBHOOK_URL ?? "").trim();
}

function readNonEmptyString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

interface GmailSendMetadata {
  gmailMessageId: string | null;
  gmailThreadId: string | null;
}

/**
 * Extracts both Gmail message ID and thread ID from n8n's Gmail (Send) node output,
 * supporting direct objects, item arrays, and common n8n wrapper objects.
 */
function extractGmailSendMetadata(raw: unknown, depth = 0): GmailSendMetadata {
  if (depth > MAX_EXTRACT_DEPTH || raw == null) {
    return { gmailMessageId: null, gmailThreadId: null };
  }

  if (Array.isArray(raw)) {
    let combined: GmailSendMetadata = { gmailMessageId: null, gmailThreadId: null };
    for (const item of raw) {
      const nested = extractGmailSendMetadata(item, depth + 1);
      combined = {
        gmailMessageId: combined.gmailMessageId ?? nested.gmailMessageId,
        gmailThreadId: combined.gmailThreadId ?? nested.gmailThreadId,
      };
      if (combined.gmailMessageId && combined.gmailThreadId) {
        return combined;
      }
    }
    return combined;
  }

  if (typeof raw === "object") {
    const obj = raw as Record<string, unknown>;

    let gmailMessageId =
      readNonEmptyString(obj.gmailMessageId) ??
      readNonEmptyString(obj.gmail_message_id) ??
      readNonEmptyString(obj.messageId) ??
      readNonEmptyString(obj.id);

    let gmailThreadId =
      readNonEmptyString(obj.gmailThreadId) ??
      readNonEmptyString(obj.gmail_thread_id) ??
      readNonEmptyString(obj.threadId);

    if (gmailMessageId && gmailThreadId) {
      return { gmailMessageId, gmailThreadId };
    }

    for (const key of WRAPPER_KEYS) {
      if (obj[key] !== undefined && obj[key] !== null) {
        const nested = extractGmailSendMetadata(obj[key], depth + 1);
        gmailMessageId = gmailMessageId ?? nested.gmailMessageId;
        gmailThreadId = gmailThreadId ?? nested.gmailThreadId;
        if (gmailMessageId && gmailThreadId) {
          return { gmailMessageId, gmailThreadId };
        }
      }
    }

    return { gmailMessageId, gmailThreadId };
  }

  return { gmailMessageId: null, gmailThreadId: null };
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isMongoConfigured()) {
    return NextResponse.json(
      { error: "MongoDB is not configured on the server." },
      { status: 503 }
    );
  }

  const webhookUrl = getFollowUpWebhookUrl();
  if (!webhookUrl) {
    return NextResponse.json(
      {
        error:
          "Sales follow-up webhook is not configured on the server. Set N8N_SALES_FOLLOWUP_WEBHOOK_URL in .env.local.",
      },
      { status: 503 }
    );
  }

  let parsedWebhookUrl: URL;
  try {
    parsedWebhookUrl = new URL(webhookUrl);
  } catch {
    return NextResponse.json(
      { error: "Server follow-up webhook URL configuration is invalid." },
      { status: 500 }
    );
  }

  if (parsedWebhookUrl.protocol !== "http:" && parsedWebhookUrl.protocol !== "https:") {
    return NextResponse.json(
      { error: "Server follow-up webhook URL configuration is invalid." },
      { status: 500 }
    );
  }

  const { id } = await context.params;
  if (!ObjectId.isValid(id)) {
    return NextResponse.json(
      { error: "Invalid lead identifier." },
      { status: 400 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  if (!body || typeof body !== "object") {
    return NextResponse.json(
      { error: "Request body must be a JSON object." },
      { status: 400 }
    );
  }

  const data = body as Record<string, unknown>;
  const to = typeof data.to === "string" ? data.to.trim() : "";
  const subject = typeof data.subject === "string" ? data.subject.trim() : "";
  const message = typeof data.message === "string" ? data.message.trim() : "";

  if (!EMAIL_PATTERN.test(to)) {
    return NextResponse.json(
      { error: "A valid recipient email ('to') is required." },
      { status: 400 }
    );
  }

  if (!subject) {
    return NextResponse.json(
      { error: "Email subject ('subject') is required." },
      { status: 400 }
    );
  }

  if (!message) {
    return NextResponse.json(
      { error: "Email message ('message') is required." },
      { status: 400 }
    );
  }

  let lead;
  try {
    lead = await findStoredSalesLeadById(id);
  } catch (error) {
    const errMsg =
      error instanceof Error ? error.message : "Failed to load lead from MongoDB.";
    return NextResponse.json({ error: errMsg }, { status: 500 });
  }

  if (!lead) {
    return NextResponse.json({ error: "Lead not found." }, { status: 404 });
  }

  const storedEmail = lead.email.trim().toLowerCase();
  if (!storedEmail) {
    return NextResponse.json(
      { error: "This lead does not have a stored email address in MongoDB." },
      { status: 400 }
    );
  }

  if (to.toLowerCase() !== storedEmail) {
    return NextResponse.json(
      { error: "Recipient email must match the lead's stored email address." },
      { status: 400 }
    );
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30000);

  try {
    const n8nResponse = await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      signal: controller.signal,
      body: JSON.stringify({
        to,
        subject,
        message,
      }),
    });

    if (!n8nResponse.ok) {
      const failureMessage = `n8n follow-up workflow failed with HTTP ${n8nResponse.status}.`;
      await recordStoredFollowUpEmailFailed({
        id,
        errorMessage: failureMessage,
        subject,
      }).catch(() => {});

      return NextResponse.json({ error: failureMessage }, { status: 502 });
    }

    const rawResponseText = await n8nResponse.text();
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawResponseText);
    } catch {
      const failureMessage =
        "n8n follow-up workflow returned an invalid non-JSON response.";
      await recordStoredFollowUpEmailFailed({
        id,
        errorMessage: failureMessage,
        subject,
      }).catch(() => {});

      return NextResponse.json({ error: failureMessage }, { status: 502 });
    }

    const { gmailMessageId, gmailThreadId } = extractGmailSendMetadata(parsedJson);
    if (!gmailMessageId || !gmailThreadId) {
      const missingParts = [
        !gmailMessageId ? "Gmail message ID" : null,
        !gmailThreadId ? "Gmail thread ID" : null,
      ]
        .filter(Boolean)
        .join(" and ");

      const failureMessage = `n8n completed without returning a ${missingParts}. Ensure the Webhook node responds with the Gmail Send node output (id and threadId) so reply tracking can operate.`;
      await recordStoredFollowUpEmailFailed({
        id,
        errorMessage: failureMessage,
        subject,
      }).catch(() => {});

      return NextResponse.json({ error: failureMessage }, { status: 502 });
    }

    const emailSentAt = new Date().toISOString();
    const updatedLead = await recordStoredFollowUpEmailSent({
      id,
      gmailMessageId,
      gmailThreadId,
      emailSentAt,
      subject,
    });

    if (!updatedLead) {
      return NextResponse.json({ error: "Lead not found." }, { status: 404 });
    }

    return NextResponse.json(
      {
        lead: updatedLead,
        gmailMessageId,
        gmailThreadId,
        emailSentAt,
      },
      { status: 200 }
    );
  } catch (error) {
    const isTimeout =
      error instanceof DOMException && error.name === "AbortError";
    const failureMessage = isTimeout
      ? "n8n follow-up workflow timed out after 30 seconds."
      : "Failed to reach the n8n follow-up workflow.";

    await recordStoredFollowUpEmailFailed({
      id,
      errorMessage: failureMessage,
      subject,
    }).catch(() => {});

    return NextResponse.json(
      { error: failureMessage },
      { status: isTimeout ? 504 : 502 }
    );
  } finally {
    clearTimeout(timeoutId);
  }
}
