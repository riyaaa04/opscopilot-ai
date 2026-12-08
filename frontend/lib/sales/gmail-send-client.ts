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

export interface GmailSendMetadata {
  gmailMessageId: string | null;
  gmailThreadId: string | null;
}

export function extractGmailSendMetadata(raw: unknown, depth = 0): GmailSendMetadata {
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

export type DispatchGmailResult =
  | { ok: true; gmailMessageId: string; gmailThreadId: string }
  | { ok: false; status: number; error: string };

/**
 * Dispatches an approved email through the server-only `N8N_SALES_FOLLOWUP_WEBHOOK_URL`
 * and requires both Gmail message ID and thread ID from the completed response.
 */
export async function dispatchEmailViaN8nFollowUp(params: {
  to: string;
  subject: string;
  message: string;
}): Promise<DispatchGmailResult> {
  const webhookUrl = getFollowUpWebhookUrl();
  if (!webhookUrl) {
    return {
      ok: false,
      status: 503,
      error:
        "Sales follow-up webhook is not configured on the server. Set N8N_SALES_FOLLOWUP_WEBHOOK_URL in .env.local.",
    };
  }

  let parsedWebhookUrl: URL;
  try {
    parsedWebhookUrl = new URL(webhookUrl);
  } catch {
    return {
      ok: false,
      status: 500,
      error: "Server follow-up webhook URL configuration is invalid.",
    };
  }

  if (parsedWebhookUrl.protocol !== "http:" && parsedWebhookUrl.protocol !== "https:") {
    return {
      ok: false,
      status: 500,
      error: "Server follow-up webhook URL configuration is invalid.",
    };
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
        to: params.to,
        subject: params.subject,
        message: params.message,
      }),
    });

    if (!n8nResponse.ok) {
      return {
        ok: false,
        status: 502,
        error: `n8n follow-up workflow failed with HTTP ${n8nResponse.status}.`,
      };
    }

    const rawResponseText = await n8nResponse.text();
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawResponseText);
    } catch {
      return {
        ok: false,
        status: 502,
        error: "n8n follow-up workflow returned an invalid non-JSON response.",
      };
    }

    const { gmailMessageId, gmailThreadId } = extractGmailSendMetadata(parsedJson);
    if (!gmailMessageId || !gmailThreadId) {
      const missingParts = [
        !gmailMessageId ? "Gmail message ID" : null,
        !gmailThreadId ? "Gmail thread ID" : null,
      ]
        .filter(Boolean)
        .join(" and ");

      return {
        ok: false,
        status: 502,
        error: `n8n completed without returning a ${missingParts}. Ensure the Webhook node responds with the Gmail Send node output (id and threadId).`,
      };
    }

    return {
      ok: true,
      gmailMessageId,
      gmailThreadId,
    };
  } catch (error) {
    const isTimeout =
      error instanceof DOMException && error.name === "AbortError";
    return {
      ok: false,
      status: isTimeout ? 504 : 502,
      error: isTimeout
        ? "n8n follow-up workflow timed out after 30 seconds."
        : "Failed to reach the n8n follow-up workflow.",
    };
  } finally {
    clearTimeout(timeoutId);
  }
}
