import { NextResponse } from "next/server";
import { isMongoConfigured } from "@/lib/db/mongodb";
import { recordStoredLeadReplyAnalysisByThreadId } from "@/lib/db/sales-leads-repository";
import { cleanAiTextArtifacts } from "@/lib/sales/ai-output-formatter";
import { verifyIncomingReplyWebhook } from "@/lib/sales/reply-webhook-auth";

const ANALYSIS_WRAPPER_KEYS = ["analysis", "output", "data", "json"] as const;

function readOptionalString(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function unwrapAnalysisSource(
  root: Record<string, unknown>,
  depth = 0
): Record<string, unknown> {
  if (depth > 3) return root;

  for (const key of ANALYSIS_WRAPPER_KEYS) {
    const candidate = root[key];
    if (candidate && typeof candidate === "object" && !Array.isArray(candidate)) {
      const nested = candidate as Record<string, unknown>;
      if (
        typeof nested.intent === "string" ||
        typeof nested.responseSubject === "string" ||
        typeof nested.output === "object"
      ) {
        return unwrapAnalysisSource(nested, depth + 1);
      }
    }
  }
  return root;
}

export async function POST(request: Request) {
  const authError = verifyIncomingReplyWebhook(request);
  if (authError) {
    return authError;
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

  const root = body as Record<string, unknown>;
  const analysisSource = unwrapAnalysisSource(root);

  const threadId =
    readOptionalString(root.threadId) ??
    readOptionalString(root.gmailThreadId) ??
    readOptionalString(analysisSource.threadId) ??
    readOptionalString(analysisSource.gmailThreadId);

  if (!threadId) {
    return NextResponse.json(
      { error: "A valid Gmail 'threadId' (or 'gmailThreadId') is required." },
      { status: 400 }
    );
  }

  const rawMessageId =
    root.messageId ??
    root.gmailMessageId ??
    analysisSource.messageId ??
    analysisSource.gmailMessageId;

  if (
    rawMessageId !== undefined &&
    rawMessageId !== null &&
    typeof rawMessageId !== "string"
  ) {
    return NextResponse.json(
      { error: "'messageId' must be a string when provided." },
      { status: 400 }
    );
  }

  const messageId =
    readOptionalString(root.messageId) ??
    readOptionalString(root.gmailMessageId) ??
    readOptionalString(analysisSource.messageId) ??
    readOptionalString(analysisSource.gmailMessageId);

  const from =
    readOptionalString(root.from) ?? readOptionalString(analysisSource.from);
  const snippet =
    readOptionalString(root.snippet) ?? readOptionalString(analysisSource.snippet);
  const rawReceivedAt =
    readOptionalString(root.receivedAt) ??
    readOptionalString(analysisSource.receivedAt);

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

  const intent = cleanAiTextArtifacts(
    readOptionalString(analysisSource.intent) ?? "",
    { stripMarkdown: true }
  );
  const sentiment = cleanAiTextArtifacts(
    readOptionalString(analysisSource.sentiment) ?? "",
    { stripMarkdown: true }
  );
  const buyingIntent = cleanAiTextArtifacts(
    readOptionalString(analysisSource.buyingIntent) ?? "",
    { stripMarkdown: true }
  );
  const intentExplanation = cleanAiTextArtifacts(
    readOptionalString(analysisSource.intentExplanation) ?? "",
    { stripMarkdown: true }
  );
  const recommendedAction = cleanAiTextArtifacts(
    readOptionalString(analysisSource.recommendedAction) ?? "",
    { stripMarkdown: true }
  );
  const responseSubject = cleanAiTextArtifacts(
    readOptionalString(analysisSource.responseSubject) ?? "",
    { stripMarkdown: true }
  ).replace(/^subject:\s*/i, "").trim();
  const responseBody = cleanAiTextArtifacts(
    readOptionalString(analysisSource.responseBody) ?? "",
    { stripMarkdown: true }
  );

  const missingFields = [
    !intent ? "intent" : null,
    !sentiment ? "sentiment" : null,
    !buyingIntent ? "buyingIntent" : null,
    !intentExplanation ? "intentExplanation" : null,
    !recommendedAction ? "recommendedAction" : null,
    !responseSubject ? "responseSubject" : null,
    !responseBody ? "responseBody" : null,
  ].filter((field): field is string => field !== null);

  if (missingFields.length > 0) {
    return NextResponse.json(
      {
        error: `Missing required Gemini reply analysis fields: ${missingFields.join(", ")}.`,
      },
      { status: 400 }
    );
  }

  try {
    const result = await recordStoredLeadReplyAnalysisByThreadId({
      threadId,
      messageId,
      from,
      snippet,
      receivedAt,
      analysis: {
        intent,
        sentiment,
        buyingIntent,
        intentExplanation,
        recommendedAction,
        responseSubject,
        responseBody,
      },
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
      error instanceof Error
        ? error.message
        : "Failed to save reply analysis.";
    return NextResponse.json({ error: errMessage }, { status: 500 });
  }
}
