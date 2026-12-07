import type {
  FollowUpStatus,
  LeadPriority,
  LeadScoreBreakdownItem,
  LeadSubmissionInput,
  LeadTemperature,
  SalesLead,
  ScoringCriterionKey,
} from "@/types/operations";

export interface ScoringDimension {
  key: ScoringCriterionKey;
  label: string;
  maxPoints: number;
  criteria: string;
}

/**
 * Consistent 100-point lead scoring framework shared with the n8n AI workflow
 * and rendered in the Lead Details Drawer.
 */
export const LEAD_SCORING_RUBRIC: ScoringDimension[] = [
  {
    key: "budgetFit",
    label: "Budget Fit",
    maxPoints: 30,
    criteria:
      "Evaluate the stated budget amount and currency relative to AI Business Operations automation scope (0–30 pts; 0 if missing or invalid).",
  },
  {
    key: "problemClarity",
    label: "Business Problem Clarity",
    maxPoints: 25,
    criteria:
      "Evaluate how clearly and specifically the customer describes their operational pain points, bottlenecks, or workflow gaps (0–25 pts; low if vague or placeholder).",
  },
  {
    key: "productRelevance",
    label: "Product / Service Relevance",
    maxPoints: 20,
    criteria:
      "Evaluate how directly the requested product/service aligns with OpsCopilot AI automation capabilities (0–20 pts).",
  },
  {
    key: "purchaseIntent",
    label: "Purchase Intent & Urgency",
    maxPoints: 15,
    criteria:
      "Evaluate concrete buying signals such as target timeline, demo/pilot readiness, or urgent replacement need (0–15 pts).",
  },
  {
    key: "companyContext",
    label: "Company / Business Context",
    maxPoints: 10,
    criteria:
      "Evaluate company profile, team/operational context, and stakeholder clarity from the provided business details (0–10 pts).",
  },
];

export const PRIORITY_SCORE_BANDS: Record<
  LeadTemperature,
  { min: number; max: number; sla: string; summary: string }
> = {
  Hot: {
    min: 80,
    max: 100,
    sla: "Follow up within 2 hours",
    summary: "Strong budget fit with clear problem, relevance, and near-term buying intent.",
  },
  Warm: {
    min: 50,
    max: 79,
    sla: "Follow up within 24 hours",
    summary: "Relevant use case or budget; requires discovery or stakeholder alignment.",
  },
  Cold: {
    min: 0,
    max: 49,
    sla: "Enroll in automated nurture",
    summary: "Early exploration, constrained budget, or insufficient detail.",
  },
};

export function derivePriorityFromScore(score: number): LeadTemperature {
  const safeScore = Number.isFinite(score) ? score : 0;
  if (safeScore >= 80) return "Hot";
  if (safeScore >= 50) return "Warm";
  return "Cold";
}

const CRITERION_ALIASES: Record<ScoringCriterionKey, string[]> = {
  budgetFit: ["budgetfit", "budget_fit", "budget", "budgetalignment"],
  problemClarity: [
    "problemclarity",
    "problem_clarity",
    "businessproblemclarity",
    "business_problem_clarity",
    "clarity",
  ],
  productRelevance: [
    "productrelevance",
    "product_relevance",
    "servicerelevance",
    "productservicerelevance",
    "relevance",
  ],
  purchaseIntent: [
    "purchaseintent",
    "purchase_intent",
    "purchaseintentandurgency",
    "intent",
    "urgency",
  ],
  companyContext: [
    "companycontext",
    "company_context",
    "businesscontext",
    "companybusinesscontext",
    "fit",
  ],
};

function normalizeLookupKey(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function isLowSignalInput(value: string, minMeaningfulLength = 4): boolean {
  const trimmed = value.trim().toLowerCase();
  if (trimmed.length < minMeaningfulLength) return true;
  if (
    /^(n\/a|na|none|nil|null|test|testing|asdf|qwerty|abc|xyz|123+|sample|\.+|-+)$/i.test(
      trimmed
    )
  ) {
    return true;
  }
  const uniqueChars = new Set(trimmed.replace(/\s+/g, "")).size;
  return uniqueChars < 3;
}

function applyInformationQualityCaps(
  items: LeadScoreBreakdownItem[],
  input?: Pick<LeadSubmissionInput, "budget" | "company" | "productInterested" | "enquiryMessage">
): LeadScoreBreakdownItem[] {
  if (!input) return items;

  const numericBudget = parseBudgetAmount(input.budget);
  const weakBudget = numericBudget <= 0;
  const weakEnquiry = isLowSignalInput(input.enquiryMessage, 15);
  const weakProduct = isLowSignalInput(input.productInterested, 4);
  const weakCompany = isLowSignalInput(input.company, 2);

  return items.map((item) => {
    let cappedScore = item.score;
    let explanation = item.explanation;

    if (item.key === "budgetFit" && weakBudget) {
      cappedScore = 0;
      explanation = `${explanation} (Capped at 0/${item.maxScore}: missing or invalid budget amount.)`;
    } else if (item.key === "problemClarity" && weakEnquiry) {
      cappedScore = Math.min(cappedScore, 6);
      if (cappedScore !== item.score) {
        explanation = `${explanation} (Capped at ${cappedScore}/${item.maxScore}: enquiry lacks clear business problem detail.)`;
      }
    } else if (item.key === "productRelevance" && weakProduct) {
      cappedScore = Math.min(cappedScore, 4);
      if (cappedScore !== item.score) {
        explanation = `${explanation} (Capped at ${cappedScore}/${item.maxScore}: product/service interest is missing or vague.)`;
      }
    } else if (item.key === "purchaseIntent" && weakEnquiry) {
      cappedScore = Math.min(cappedScore, 4);
      if (cappedScore !== item.score) {
        explanation = `${explanation} (Capped at ${cappedScore}/${item.maxScore}: insufficient intent or timeline evidence.)`;
      }
    } else if (item.key === "companyContext" && weakCompany) {
      cappedScore = Math.min(cappedScore, 2);
      if (cappedScore !== item.score) {
        explanation = `${explanation} (Capped at ${cappedScore}/${item.maxScore}: missing or generic company context.)`;
      }
    }

    return {
      ...item,
      score: Math.round(Math.min(item.maxScore, Math.max(0, cappedScore)) * 10) / 10,
      explanation,
    };
  });
}

function findMatchingEntry(
  rawBreakdown: unknown,
  dim: ScoringDimension
): Record<string, unknown> | null {
  const aliases = new Set(CRITERION_ALIASES[dim.key]);

  if (Array.isArray(rawBreakdown)) {
    for (const entry of rawBreakdown) {
      if (!entry || typeof entry !== "object") continue;
      const record = entry as Record<string, unknown>;
      const candidateKey = normalizeLookupKey(
        String(record.key ?? record.criterion ?? record.name ?? record.label ?? "")
      );
      if (aliases.has(candidateKey)) {
        return record;
      }
    }
    return null;
  }

  if (rawBreakdown && typeof rawBreakdown === "object") {
    const obj = rawBreakdown as Record<string, unknown>;
    for (const [k, v] of Object.entries(obj)) {
      if (aliases.has(normalizeLookupKey(k))) {
        if (v && typeof v === "object" && !Array.isArray(v)) {
          return v as Record<string, unknown>;
        }
      }
    }
  }

  return null;
}

export type ScoreBreakdownValidationResult =
  | {
      valid: true;
      breakdown: LeadScoreBreakdownItem[];
      totalScore: number;
      priority: LeadTemperature;
    }
  | {
      valid: false;
      error: string;
    };

/**
 * Strictly validates an AI-evaluated 5-criterion scoreBreakdown.
 * Never estimates or fabricates criterion scores from a final lead score.
 */
export function validateAiScoreBreakdown(params: {
  rawBreakdown: unknown;
  inputContext?: Pick<
    LeadSubmissionInput,
    "budget" | "company" | "productInterested" | "enquiryMessage"
  >;
}): ScoreBreakdownValidationResult {
  const { rawBreakdown, inputContext } = params;

  if (!rawBreakdown || (typeof rawBreakdown !== "object" && !Array.isArray(rawBreakdown))) {
    return {
      valid: false,
      error:
        "The AI response did not include a 'scoreBreakdown' covering all 5 scoring criteria. Update your n8n AI prompt and Structured Output Parser schema to return 'scoreBreakdown'.",
    };
  }

  const items: LeadScoreBreakdownItem[] = [];

  for (const dim of LEAD_SCORING_RUBRIC) {
    const entry = findMatchingEntry(rawBreakdown, dim);
    if (!entry) {
      return {
        valid: false,
        error: `Missing AI score breakdown entry for "${dim.label}" (${dim.key}, max ${dim.maxPoints} pts).`,
      };
    }

    const rawScore = entry.score ?? entry.points ?? entry.value;
    const numericScore = Number(rawScore);
    if (
      rawScore === undefined ||
      rawScore === null ||
      String(rawScore).trim() === "" ||
      !Number.isFinite(numericScore) ||
      numericScore < 0 ||
      numericScore > dim.maxPoints
    ) {
      return {
        valid: false,
        error: `Invalid AI score for "${dim.label}": expected a number between 0 and ${dim.maxPoints}.`,
      };
    }

    const explanationRaw =
      typeof entry.explanation === "string"
        ? entry.explanation.trim()
        : typeof entry.reason === "string"
          ? entry.reason.trim()
          : typeof entry.notes === "string"
            ? entry.notes.trim()
            : "";

    if (explanationRaw.length < 8) {
      return {
        valid: false,
        error: `Missing evidence-based explanation for "${dim.label}" in AI score breakdown.`,
      };
    }

    items.push({
      key: dim.key,
      label: dim.label,
      score: Math.round(numericScore * 10) / 10,
      maxScore: dim.maxPoints,
      explanation: explanationRaw,
    });
  }

  const guardedItems = applyInformationQualityCaps(items, inputContext);
  const totalScore = Math.min(
    100,
    Math.max(
      0,
      Math.round(guardedItems.reduce((sum, item) => sum + item.score, 0) * 10) / 10
    )
  );

  return {
    valid: true,
    breakdown: guardedItems,
    totalScore,
    priority: derivePriorityFromScore(totalScore),
  };
}

export function buildN8nScoringPromptText(): string {
  return [
    "Evaluate the customer lead independently across all 5 criteria below and provide a short, evidence-based explanation for each criterion referencing the actual customer details provided:",
    "1. budgetFit (Budget Fit, 0–30 points): Evaluate stated budget and currency against project scope. Score 0 if missing or invalid.",
    "2. problemClarity (Business Problem Clarity, 0–25 points): Evaluate specificity of operational pain points and workflow bottlenecks. Score low (0–6) if vague, generic, or placeholder.",
    "3. productRelevance (Product / Service Relevance, 0–20 points): Evaluate alignment between requested product/service and AI Business Operations automation.",
    "4. purchaseIntent (Purchase Intent & Urgency, 0–15 points): Evaluate timeline, demo/pilot readiness, or urgent need. Score low (0–4) if exploratory or unclear.",
    "5. companyContext (Company / Business Context, 0–10 points): Evaluate company profile, scale, and stakeholder context. Score low (0–3) if missing or generic.",
    "Rules:",
    "- Calculate leadScore strictly as the exact sum of the 5 individual criterion scores (budgetFit + problemClarity + productRelevance + purchaseIntent + companyContext).",
    "- Assign leadCategory / priority strictly from leadScore: HOT (80–100), WARM (50–79), COLD (0–49).",
    "- Invalid, missing, or placeholder input must receive low/zero points—never inflate scores.",
    "- Return scoreBreakdown as an array of 5 objects with fields: { key, label, score, maxScore, explanation }.",
  ].join("\n");
}

export function parseBudgetAmount(budgetInput: string | number): number {
  if (typeof budgetInput === "number" && Number.isFinite(budgetInput)) {
    return Math.max(0, Math.round(budgetInput));
  }
  const raw = String(budgetInput ?? "").trim();
  if (!raw) return 0;

  const lower = raw.toLowerCase();
  const numericMatch = lower.replace(/,/g, "").match(/(\d+(?:\.\d+)?)/);
  if (!numericMatch) return 0;

  let value = Number.parseFloat(numericMatch[1]);
  if (!Number.isFinite(value)) return 0;

  if (/\b\d+(?:\.\d+)?\s*m\b/.test(lower) || lower.includes("million")) {
    value *= 1_000_000;
  } else if (/\d+(?:\.\d+)?\s*k\b/.test(lower)) {
    value *= 1_000;
  }

  return Math.max(0, Math.round(value));
}

export function mapTemperatureToInternalPriority(temp: LeadTemperature): LeadPriority {
  if (temp === "Hot") return "Critical";
  if (temp === "Warm") return "High";
  return "Low";
}

export function deriveDefaultFollowUpStatus(temp: LeadTemperature): FollowUpStatus {
  if (temp === "Hot" || temp === "Warm") {
    return "Follow-Up Required";
  }
  return "Nurture Queue";
}

export function isFollowUpRequired(
  lead: Pick<SalesLead, "followUpStatus" | "temperature" | "requiresFollowUp">
): boolean {
  if (lead.followUpStatus === "Completed" || lead.followUpStatus === "Nurture Queue") {
    return false;
  }
  if (lead.followUpStatus === "Replied") {
    return typeof lead.requiresFollowUp === "boolean" ? lead.requiresFollowUp : true;
  }
  if (typeof lead.requiresFollowUp === "boolean") {
    return lead.requiresFollowUp;
  }
  return (
    lead.followUpStatus === "Follow-Up Required" ||
    lead.followUpStatus === "Awaiting Reply" ||
    lead.followUpStatus === "Scheduled" ||
    lead.temperature === "Hot"
  );
}
