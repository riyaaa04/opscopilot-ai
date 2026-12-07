import { createHash, timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";
import { isMongoConfigured } from "@/lib/db/mongodb";
import { recordStoredLeadReplyByThreadId } from "@/lib/db/sales-leads-repository";

function getReplyWebhookSecret(): string {
  return (process.env.N8N_REPLY_WEBHOOK_SECRET ?? "").trim();
}

function verifyWebhookSecret(provided: string, expected: string): boolean {
  if (!provided || !expected) {
    return false;
  }
  const providedDigest = createHash("sha256").update(provided, "utf8").digest();
  const expectedDigest = createHash("sha256").update(expected, "utf8").digest();
  return timingSafeEqual(providedDigest, expectedDigest);
}

function readOptionalString(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export async function POST(request: Request) {
  const configuredSecret = getReplyWebhookSecret();
  if (!configuredSecret) {
    return NextResponse.json(
      {
        error:
          "Reply webhook authentication is not configured on the server. Set N8N_REPLY_WEBHOOK_SECRET in .env.local.",
      },
      { status: 503 }
    );
  }

  const providedSecret = (request.headers.get("x-webhook-secret") ?? "").trim();
  if (!verifyWebhookSecret(providedSecret, configuredSecret)) {
    return NextResponse.json(
      { error: "Unauthorized webhook request." },
      { status: 401 }
    );
  }

  if (!isMongoConfigured()) {
    return NextResponse.json(
      { error: "MongoDB is not configured on the server." },
      { status: 503 }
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

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json(
      { error: "Request body must be a JSON object." },
      { status: 400 }
    );
  }

  const data = body as Record<string, unknown>;
  const threadId =
    readOptionalString(data.threadId) ?? readOptionalString(data.gmailThreadId);

  if (!threadId) {
    return NextResponse.json(
      { error: "A valid Gmail 'threadId' (or 'gmailThreadId') is required." },
      { status: 400 }
    );
  }

  const rawMessageId = data.messageId ?? data.gmailMessageId;
  if (rawMessageId !== undefined && rawMessageId !== null && typeof rawMessageId !== "string") {
    return NextResponse.json(
      { error: "'messageId' must be a string when provided." },
      { status: 400 }
    );
  }
  const messageId =
    readOptionalString(data.messageId) ?? readOptionalString(data.gmailMessageId);

  const from = readOptionalString(data.from);
  const subject = readOptionalString(data.subject);
  const snippet = readOptionalString(data.snippet);
  const rawReceivedAt = readOptionalString(data.receivedAt);

  let receivedAt: string;
  if (rawReceivedAt) {
    const parsedDate = Date.parse(rawReceivedAt);
    if (Number.isNaN(parsedDate)) {
      return NextResponse.json(
        { error: "'receivedAt' must be a valid ISO date string when provided." },
        { status: 400 }
      );
    }
    receivedAt = new Date(parsedDate).toISOString();
  } else {
    receivedAt = new Date().toISOString();
  }

  try {
    const result = await recordStoredLeadReplyByThreadId({
      threadId,
      messageId,
      from,
      subject,
      snippet,
      receivedAt,
    });

    if (result.status === "not_found") {
      return NextResponse.json({ matched: false }, { status: 200 });
    }

    if (result.status === "ignored_outbound_echo") {
      return NextResponse.json(
        {
          matched: true,
          updated: false,
          ignored: "outbound-echo",
          leadId: result.leadId,
        },
        { status: 200 }
      );
    }

    if (result.status === "duplicate") {
      return NextResponse.json(
        {
          matched: true,
          updated: false,
          duplicate: true,
          lead: result.lead,
        },
        { status: 200 }
      );
    }

    return NextResponse.json(
      {
        matched: true,
        updated: true,
        lead: result.lead,
      },
      { status: 200 }
    );
  } catch (error) {
    const errMessage =
      error instanceof Error ? error.message : "Failed to record lead reply.";
    return NextResponse.json({ error: errMessage }, { status: 500 });
  }
}
