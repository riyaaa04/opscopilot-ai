import { ObjectId } from "mongodb";
import { NextResponse } from "next/server";
import { isMongoConfigured } from "@/lib/db/mongodb";
import {
  findStoredSalesLeadById,
  recordStoredReplyResponseFailed,
  recordStoredReplyResponseSent,
} from "@/lib/db/sales-leads-repository";
import { dispatchEmailViaN8nFollowUp } from "@/lib/sales/gmail-send-client";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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

  if (!body || typeof body !== "object" || Array.isArray(body)) {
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

  if (!lead.replyAnalysis) {
    return NextResponse.json(
      { error: "No customer reply analysis draft found for this lead." },
      { status: 400 }
    );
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

  const dispatch = await dispatchEmailViaN8nFollowUp({
    to,
    subject,
    message,
  });

  if (!dispatch.ok) {
    await recordStoredReplyResponseFailed({
      id,
      errorMessage: dispatch.error,
    }).catch(() => {});

    return NextResponse.json(
      { error: dispatch.error },
      { status: dispatch.status }
    );
  }

  const responseSentAt = new Date().toISOString();
  const updatedLead = await recordStoredReplyResponseSent({
    id,
    responseGmailMessageId: dispatch.gmailMessageId,
    responseGmailThreadId: dispatch.gmailThreadId,
    responseSentAt,
    subject,
    message,
  });

  if (!updatedLead) {
    return NextResponse.json({ error: "Lead not found." }, { status: 404 });
  }

  return NextResponse.json(
    {
      lead: updatedLead,
      responseGmailMessageId: dispatch.gmailMessageId,
      responseGmailThreadId: dispatch.gmailThreadId,
      responseSentAt,
    },
    { status: 200 }
  );
}
