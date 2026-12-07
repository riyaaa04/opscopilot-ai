import { NextResponse } from "next/server";
import { isMongoConfigured } from "@/lib/db/mongodb";
import { updateStoredSalesLeadFollowUp } from "@/lib/db/sales-leads-repository";
import type { FollowUpStatus } from "@/types/operations";

const ALLOWED_FOLLOW_UP_STATUSES: FollowUpStatus[] = [
  "Follow-Up Required",
  "Scheduled",
  "Sequence Active",
  "Awaiting Reply",
  "Replied",
  "Qualified Call Booked",
  "Nurture Queue",
  "Completed",
];

export async function PATCH(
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
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const followUpStatus =
    body && typeof body === "object"
      ? (body as Record<string, unknown>).followUpStatus
      : undefined;

  if (
    typeof followUpStatus !== "string" ||
    !ALLOWED_FOLLOW_UP_STATUSES.includes(followUpStatus as FollowUpStatus)
  ) {
    return NextResponse.json(
      { error: "Invalid followUpStatus value." },
      { status: 400 }
    );
  }

  try {
    const updated = await updateStoredSalesLeadFollowUp(
      id,
      followUpStatus as FollowUpStatus
    );

    if (!updated) {
      return NextResponse.json({ error: "Lead not found." }, { status: 404 });
    }

    return NextResponse.json({ lead: updated }, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to update lead.";
    const status = message.includes("Invalid lead identifier") ? 400 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
