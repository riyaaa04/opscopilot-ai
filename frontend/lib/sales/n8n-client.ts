import { formatCurrency } from "@/lib/formatters";
import {
  cleanAiTextArtifacts,
  formatFollowUpEmail,
  normalizeBudgetCurrencyInText,
} from "@/lib/sales/ai-output-formatter";
import {
  buildN8nScoringPromptText,
  LEAD_SCORING_RUBRIC,
  parseBudgetAmount,
  PRIORITY_SCORE_BANDS,
  validateAiScoreBreakdown,
} from "@/lib/sales/scoring-rubric";
import type {
  LeadCurrency,
  LeadSubmissionInput,
  LeadTemperature,
  N8nLeadQualificationResponse,
} from "@/types/operations";

export type SalesWebhookErrorCode =
  | "NOT_CONFIGURED"
  | "INVALID_URL"
  | "TIMEOUT"
  | "NETWORK_ERROR"
  | "HTTP_ERROR"
  | "INVALID_RESPONSE"
  | "INVALID_SCORE_BREAKDOWN";

export class SalesWebhookError extends Error {
  code: SalesWebhookErrorCode;
  status?: number;

  constructor(message: string, code: SalesWebhookErrorCode, status?: number) {
    super(message);
    this.name = "SalesWebhookError";
    this.code = code;
    this.status = status;
  }
}

export function getSalesWebhookUrl(): string {
  return (process.env.NEXT_PUBLIC_N8N_SALES_WEBHOOK_URL ?? "").trim();
}

export function isSalesWebhookConfigured(): boolean {
  return getSalesWebhookUrl().length > 0;
}

const WRAPPER_KEYS = ["output", "data", "json", "text", "response"] as const;
const MAX_UNWRAP_DEPTH = 5;

function stripMarkdownJsonFences(text: string): string {
  const trimmed = text.trim();
  const fencedMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fencedMatch && fencedMatch[1]) {
    return fencedMatch[1].trim();
  }
  return trimmed;
}

function tryParseJsonString(value: string): unknown | null {
  const cleaned = stripMarkdownJsonFences(value);
  if (!cleaned) return null;
  try {
    return JSON.parse(cleaned);
  } catch {
    return null;
  }
}

function unwrapPayload(raw: unknown, depth = 0): Record<string, unknown> | null {
  if (depth > MAX_UNWRAP_DEPTH || raw == null) {
    return null;
  }

  if (typeof raw === "string") {
    const parsed = tryParseJsonString(raw);
    return parsed !== null ? unwrapPayload(parsed, depth + 1) : null;
  }

  if (Array.isArray(raw)) {
    if (raw.length === 0) return null;
    return unwrapPayload(raw[0], depth + 1);
  }

  if (typeof raw === "object") {
    const obj = raw as Record<string, unknown>;
    for (const key of WRAPPER_KEYS) {
      const wrapped = obj[key];
      if (wrapped !== undefined && wrapped !== null) {
        if (typeof wrapped === "string") {
          const parsed = tryParseJsonString(wrapped);
          if (parsed !== null) {
            const unwrapped = unwrapPayload(parsed, depth + 1);
            if (unwrapped) return unwrapped;
          }
        } else if (typeof wrapped === "object") {
          const unwrapped = unwrapPayload(wrapped, depth + 1);
          if (unwrapped) return unwrapped;
        }
      }
    }
    return obj;
  }

  return null;
}

function readTrimmedString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function combineLabeledSections(
  sections: Array<{ label: string; value: string }>
): string {
  return sections
    .filter((section) => section.value.length > 0)
    .map((section) => `${section.label}: ${section.value}`)
    .join("\n\n");
}

function normalizeCurrency(value: unknown): LeadCurrency | undefined {
  if (typeof value !== "string") return undefined;
  const normalized = value.trim().toUpperCase();
  if (normalized === "INR" || normalized === "USD") {
    return normalized;
  }
  return undefined;
}

function normalizePriority(value: unknown): LeadTemperature | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase();
  if (normalized === "hot") return "Hot";
  if (normalized === "warm") return "Warm";
  if (normalized === "cold") return "Cold";
  return null;
}

export function parseN8nQualificationResponse(
  raw: unknown,
  fallbackInput: LeadSubmissionInput
): N8nLeadQualificationResponse {
  const record = unwrapPayload(raw);
  if (!record) {
    throw new SalesWebhookError(
      "The n8n webhook returned an empty or non-JSON object response.",
      "INVALID_RESPONSE"
    );
  }

  const rawBreakdownInput =
    record.scoreBreakdown ?? record.breakdown ?? record.criteriaScores;
  const hasRawScore =
    record.leadScore !== undefined &&
    record.leadScore !== null &&
    String(record.leadScore).trim() !== "";
  const rawScore = Number(record.leadScore);

  if (hasRawScore && (!Number.isFinite(rawScore) || rawScore < 0 || rawScore > 100)) {
    throw new SalesWebhookError(
      "Invalid AI response from n8n: 'leadScore' must be a number between 0 and 100.",
      "INVALID_RESPONSE"
    );
  }

  const resolvedCustomerName =
    readTrimmedString(record.customerName) || fallbackInput.customerName.trim();
  const selectedCurrency = fallbackInput.currency;
  const enteredBudget = fallbackInput.budget.trim();

  const breakdownValidation = validateAiScoreBreakdown({
    rawBreakdown: rawBreakdownInput,
    inputContext: {
      budget: enteredBudget,
      company: fallbackInput.company,
      productInterested: fallbackInput.productInterested,
      enquiryMessage: fallbackInput.enquiryMessage,
    },
  });

  if (!breakdownValidation.valid) {
    throw new SalesWebhookError(
      breakdownValidation.error,
      "INVALID_SCORE_BREAKDOWN"
    );
  }

  // Enforce arithmetic consistency when AI supplied a raw leadScore alongside raw criteria
  const rawCriteriaSum = Array.isArray(rawBreakdownInput)
    ? rawBreakdownInput.reduce((acc, item) => {
        if (!item || typeof item !== "object") return acc;
        const val = Number((item as Record<string, unknown>).score ?? (item as Record<string, unknown>).points ?? 0);
        return Number.isFinite(val) ? acc + val : acc;
      }, 0)
    : Object.values(rawBreakdownInput as Record<string, unknown>).reduce<number>(
        (acc, item) => {
          if (!item || typeof item !== "object") return acc;
          const val = Number((item as Record<string, unknown>).score ?? (item as Record<string, unknown>).points ?? 0);
          return Number.isFinite(val) ? acc + val : acc;
        },
        0
      );

  if (hasRawScore && Math.abs(rawScore - rawCriteriaSum) > 0.5) {
    throw new SalesWebhookError(
      `Inconsistent AI score: leadScore (${rawScore}) does not equal the sum of the 5 criterion scores (${rawCriteriaSum}).`,
      "INVALID_SCORE_BREAKDOWN"
    );
  }

  const rawPriority = normalizePriority(record.priority ?? record.leadCategory);
  if (!rawPriority) {
    throw new SalesWebhookError(
      "Invalid AI response from n8n: 'priority' (or 'leadCategory') must be 'Hot', 'Warm', or 'Cold'.",
      "INVALID_RESPONSE"
    );
  }

  const directReasoning = readTrimmedString(record.reasoning);
  const budgetAnalysis = readTrimmedString(record.budgetAnalysis);
  const businessProblem = readTrimmedString(record.businessProblem);
  const reasoning =
    directReasoning ||
    combineLabeledSections([
      { label: "Budget Analysis", value: budgetAnalysis },
      { label: "Business Problem", value: businessProblem },
    ]);

  const directSuggestedAction = readTrimmedString(record.suggestedAction);
  const recommendedSolution = readTrimmedString(record.recommendedSolution);
  const nextAction = readTrimmedString(record.nextAction);
  const suggestedAction =
    directSuggestedAction ||
    combineLabeledSections([
      { label: "Recommended Solution", value: recommendedSolution },
      { label: "Next Action", value: nextAction },
    ]);

  const generatedReply =
    readTrimmedString(record.generatedReply) ||
    readTrimmedString(record.followUpEmail);

  if (!reasoning || !suggestedAction || !generatedReply) {
    throw new SalesWebhookError(
      "Incomplete AI analysis returned by n8n: reasoning (or budgetAnalysis/businessProblem), suggestedAction (or recommendedSolution/nextAction), and generatedReply (or followUpEmail) are required.",
      "INVALID_RESPONSE"
    );
  }

  const formattedReasoning = normalizeBudgetCurrencyInText(
    cleanAiTextArtifacts(reasoning, { stripMarkdown: true }),
    enteredBudget,
    selectedCurrency
  );
  const formattedSuggestedAction = normalizeBudgetCurrencyInText(
    cleanAiTextArtifacts(suggestedAction, { stripMarkdown: true }),
    enteredBudget,
    selectedCurrency
  );
  const formattedGeneratedReply = formatFollowUpEmail({
    rawEmail: generatedReply,
    customerName: resolvedCustomerName,
    enteredBudget,
    currency: selectedCurrency,
  });

  const formattedBreakdown = breakdownValidation.breakdown.map((item) => ({
    ...item,
    explanation: normalizeBudgetCurrencyInText(
      cleanAiTextArtifacts(item.explanation, { stripMarkdown: true }),
      enteredBudget,
      selectedCurrency
    ),
  }));

  return {
    customerName: resolvedCustomerName,
    email: fallbackInput.email.trim() || readTrimmedString(record.email),
    company: readTrimmedString(record.company) || fallbackInput.company.trim(),
    budget:
      enteredBudget ||
      (record.budget !== undefined && record.budget !== null
        ? String(record.budget).trim()
        : ""),
    currency: selectedCurrency ?? normalizeCurrency(record.currency),
    requirements:
      fallbackInput.productInterested.trim() ||
      readTrimmedString(record.requirements),
    leadScore: breakdownValidation.totalScore,
    priority: breakdownValidation.priority,
    scoreBreakdown: formattedBreakdown,
    reasoning: formattedReasoning,
    suggestedAction: formattedSuggestedAction,
    generatedReply: formattedGeneratedReply,
  };
}

async function sendQualificationWebhookRequest(params: {
  webhookUrl: string;
  input: LeadSubmissionInput;
  retryAttempt: number;
  retryInstruction?: string;
}): Promise<N8nLeadQualificationResponse> {
  const { webhookUrl, input, retryAttempt, retryInstruction } = params;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30000);

  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      signal: controller.signal,
      body: JSON.stringify({
        customerName: input.customerName.trim(),
        email: input.email.trim(),
        company: input.company.trim(),
        budget: input.budget.trim(),
        budgetAmount: parseBudgetAmount(input.budget),
        formattedBudget: formatCurrency(parseBudgetAmount(input.budget), input.currency),
        currency: input.currency,
        requirements: input.productInterested.trim(),
        productInterested: input.productInterested.trim(),
        enquiryMessage: input.enquiryMessage.trim(),
        submittedAt: new Date().toISOString(),
        retryAttempt,
        ...(retryInstruction ? { retryInstruction } : {}),
        aiPrompt: buildN8nScoringPromptText(),
        scoringRubric: {
          currency: input.currency,
          budgetRule:
            "Use the selected currency symbol (₹ for INR, $ for USD) with properly formatted amounts in budget analysis, criterion explanations, and follow-up emails. Return clean plain-text paragraphs without escape backslashes or markdown artifacts.",
          scoringInstructions: buildN8nScoringPromptText(),
          dimensions: LEAD_SCORING_RUBRIC,
          priorityBands: PRIORITY_SCORE_BANDS,
        },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => "");
      throw new SalesWebhookError(
        `n8n webhook returned HTTP ${response.status}${errorText ? `: ${errorText.slice(0, 180)}` : "."}`,
        "HTTP_ERROR",
        response.status
      );
    }

    const rawText = await response.text();
    let json: unknown;
    try {
      json = JSON.parse(rawText);
    } catch {
      const parsedFenced = tryParseJsonString(rawText);
      if (parsedFenced === null) {
        throw new SalesWebhookError(
          "n8n webhook did not return valid JSON. Ensure the Respond to Webhook node outputs JSON.",
          "INVALID_RESPONSE"
        );
      }
      json = parsedFenced;
    }

    return parseN8nQualificationResponse(json, input);
  } catch (error) {
    if (error instanceof SalesWebhookError) {
      throw error;
    }
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new SalesWebhookError(
        "The n8n AI workflow timed out after 30 seconds. Check your n8n execution log and try again.",
        "TIMEOUT"
      );
    }
    throw new SalesWebhookError(
      "Could not reach the n8n webhook. Verify the URL is running, reachable, and allows browser CORS requests.",
      "NETWORK_ERROR"
    );
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function qualifyLeadWithN8n(
  input: LeadSubmissionInput
): Promise<N8nLeadQualificationResponse> {
  const webhookUrl = getSalesWebhookUrl();
  if (!webhookUrl) {
    throw new SalesWebhookError(
      "n8n sales webhook is not configured. Set NEXT_PUBLIC_N8N_SALES_WEBHOOK_URL in .env.local and restart the dev server.",
      "NOT_CONFIGURED"
    );
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(webhookUrl);
  } catch {
    throw new SalesWebhookError(
      "NEXT_PUBLIC_N8N_SALES_WEBHOOK_URL is not a valid URL.",
      "INVALID_URL"
    );
  }

  if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
    throw new SalesWebhookError(
      "NEXT_PUBLIC_N8N_SALES_WEBHOOK_URL must use http:// or https://.",
      "INVALID_URL"
    );
  }

  try {
    return await sendQualificationWebhookRequest({
      webhookUrl,
      input,
      retryAttempt: 0,
    });
  } catch (error) {
    if (
      error instanceof SalesWebhookError &&
      error.code === "INVALID_SCORE_BREAKDOWN"
    ) {
      // Retry once with explicit validation feedback so transient LLM omissions can recover
      return sendQualificationWebhookRequest({
        webhookUrl,
        input,
        retryAttempt: 1,
        retryInstruction: `${error.message} Return all 5 scoreBreakdown entries (budgetFit 0-30, problemClarity 0-25, productRelevance 0-20, purchaseIntent 0-15, companyContext 0-10) with evidence-based explanations whose sum equals leadScore.`,
      });
    }
    throw error;
  }
}
