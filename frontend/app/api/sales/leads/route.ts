import { NextResponse } from "next/server";
import { connection } from "next/server";
import { isMongoConfigured } from "@/lib/db/mongodb";
import {
  createStoredSalesLead,
  listStoredSalesLeads,
} from "@/lib/db/sales-leads-repository";
import { validateAiScoreBreakdown } from "@/lib/sales/scoring-rubric";
import type {
  LeadCurrency,
  LeadTemperature,
  N8nLeadQualificationResponse,
} from "@/types/operations";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateLeadPayload(body: unknown): {
  valid: true;
  qualification: N8nLeadQualificationResponse;
  enquiryMessage: string;
} | {
  valid: false;
  error: string;
} {
  if (!body || typeof body !== "object") {
    return { valid: false, error: "Request body must be a JSON object." };
  }

  const data = body as Record<string, unknown>;
  const customerName = typeof data.customerName === "string" ? data.customerName.trim() : "";
  const email = typeof data.email === "string" ? data.email.trim() : "";
  const company = typeof data.company === "string" ? data.company.trim() : "";
  const budget = typeof data.budget === "string" ? data.budget.trim() : String(data.budget ?? "").trim();
  const currencyRaw = typeof data.currency === "string" ? data.currency.trim().toUpperCase() : "";
  const allowedCurrencies: LeadCurrency[] = ["INR", "USD"];
  if (currencyRaw && !allowedCurrencies.includes(currencyRaw as LeadCurrency)) {
    return { valid: false, error: "currency must be INR or USD." };
  }
  const currency: LeadCurrency = (currencyRaw as LeadCurrency) || "INR";
  const requirements = typeof data.requirements === "string" ? data.requirements.trim() : "";
  const reasoning = typeof data.reasoning === "string" ? data.reasoning.trim() : "";
  const suggestedAction = typeof data.suggestedAction === "string" ? data.suggestedAction.trim() : "";
  const generatedReply = typeof data.generatedReply === "string" ? data.generatedReply.trim() : "";
  const enquiryMessage = typeof data.enquiryMessage === "string" ? data.enquiryMessage.trim() : "";
  const leadScore = Number(data.leadScore);

  if (!customerName) return { valid: false, error: "Customer name is required." };
  if (!EMAIL_PATTERN.test(email)) return { valid: false, error: "A valid customer email is required." };
  if (!company) return { valid: false, error: "Company name is required." };
  if (!budget) return { valid: false, error: "Budget is required." };
  if (!requirements) return { valid: false, error: "Requirements are required." };
  if (!Number.isFinite(leadScore) || leadScore < 0 || leadScore > 100) {
    return { valid: false, error: "leadScore must be a number between 0 and 100." };
  }

  const priorityRaw = typeof data.priority === "string" ? data.priority.trim() : "";
  const allowedPriorities: LeadTemperature[] = ["Hot", "Warm", "Cold"];
  if (!allowedPriorities.includes(priorityRaw as LeadTemperature)) {
    return { valid: false, error: "priority must be Hot, Warm, or Cold." };
  }

  if (!reasoning || !suggestedAction || !generatedReply) {
    return {
      valid: false,
      error: "AI analysis fields (reasoning, suggestedAction, generatedReply) are required.",
    };
  }

  const breakdownValidation = validateAiScoreBreakdown({
    rawBreakdown: data.scoreBreakdown,
  });

  if (!breakdownValidation.valid) {
    return { valid: false, error: breakdownValidation.error };
  }

  return {
    valid: true,
    qualification: {
      customerName,
      email,
      company,
      budget,
      currency,
      requirements,
      leadScore: breakdownValidation.totalScore,
      priority: breakdownValidation.priority,
      scoreBreakdown: breakdownValidation.breakdown,
      reasoning,
      suggestedAction,
      generatedReply,
    },
    enquiryMessage,
  };
}

export async function GET() {
  await connection();
  const result = await listStoredSalesLeads();

  if (result.error) {
    return NextResponse.json(
      {
        leads: [],
        databaseConfigured: result.databaseConfigured,
        error: result.error,
      },
      { status: 503 }
    );
  }

  return NextResponse.json(result, { status: 200 });
}

export async function POST(request: Request) {
  if (!isMongoConfigured()) {
    return NextResponse.json(
      {
        error:
          "MongoDB is not configured on the server. Set MONGODB_URI in .env.local to persist qualified leads.",
      },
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

  const validation = validateLeadPayload(body);
  if (!validation.valid) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  try {
    const lead = await createStoredSalesLead({
      qualification: validation.qualification,
      enquiryMessage: validation.enquiryMessage,
    });
    return NextResponse.json({ lead }, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to save lead to MongoDB.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
