import { formatCurrency } from "@/lib/formatters";
import { parseBudgetAmount } from "@/lib/sales/scoring-rubric";
import type { LeadCurrency } from "@/types/operations";

/**
 * Strips unwanted escape sequences, stray backslashes, surrounding quotes,
 * and Markdown formatting artifacts from AI-generated prose.
 */
export function cleanAiTextArtifacts(
  rawText: string,
  options: { stripMarkdown?: boolean } = {}
): string {
  if (!rawText) return "";

  let cleaned = rawText.trim();

  // Strip wrapping quotes if the LLM or serializer double-quoted the string
  if (
    (cleaned.startsWith('"') && cleaned.endsWith('"')) ||
    (cleaned.startsWith("'") && cleaned.endsWith("'"))
  ) {
    cleaned = cleaned.slice(1, -1).trim();
  }

  // Convert literal escaped newline/tab/quote sequences into real characters
  cleaned = cleaned
    .replace(/\\r\\n/g, "\n")
    .replace(/\\n/g, "\n")
    .replace(/\\r/g, "\n")
    .replace(/\\t/g, " ")
    .replace(/\\(["'`$₹])/g, "$1")
    .replace(/\\\\/g, "\\")
    .replace(/\\/g, "");

  // Normalize line endings
  cleaned = cleaned.replace(/\r\n?/g, "\n");

  if (options.stripMarkdown) {
    cleaned = cleaned
      .replace(/^```[\w-]*\n?/gm, "")
      .replace(/\n?```$/gm, "")
      .replace(/^#{1,6}\s+/gm, "")
      .replace(/\*\*(.*?)\*\*/g, "$1")
      .replace(/__(.*?)__/g, "$1");
  }

  // Trim trailing spaces per line and collapse excessive blank lines
  cleaned = cleaned
    .split("\n")
    .map((line) => line.replace(/[ \t]+$/g, ""))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return cleaned;
}

/**
 * Ensures any mention of the lead's budget inside AI reasoning or follow-up emails
 * uses the exact selected currency symbol (₹ for INR, $ for USD) and locale formatting.
 */
export function normalizeBudgetCurrencyInText(
  text: string,
  enteredBudget: string,
  currency: LeadCurrency
): string {
  if (!text) return "";

  const numericBudget = parseBudgetAmount(enteredBudget);
  if (!numericBudget) {
    return text;
  }

  const formattedTarget = formatCurrency(numericBudget, currency);
  const rawDigits = String(numericBudget);
  const commaUs = numericBudget.toLocaleString("en-US");
  const commaIn = numericBudget.toLocaleString("en-IN");

  const variants = Array.from(
    new Set([enteredBudget.trim(), rawDigits, commaUs, commaIn].filter(Boolean))
  )
    .sort((a, b) => b.length - a.length)
    .map((v) => v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));

  if (variants.length === 0) {
    return text;
  }

  const pattern = new RegExp(
    `(^|[^\\d.])(?:(?:USD|INR|Rs\\.?)\\s*|[$₹]\\s*)?(?:${variants.join("|")})(?![\\d.])`,
    "gi"
  );

  return text.replace(pattern, (_match, prefix: string) => {
    return `${prefix}${formattedTarget}`;
  });
}

const GREETING_PATTERN = /^(hi|hello|dear|hey|greetings)\b[^\n]*[,:!]?/i;
const SIGNATURE_LINE_PATTERN =
  /^(best regards|warm regards|kind regards|regards|best|sincerely|thanks|thank you|cheers)[,!]?$/i;
const SIGNATURE_INLINE_PATTERN =
  /\b(best regards|warm regards|kind regards|regards|best|sincerely|cheers),?\s+([A-Z][^\n]+)$/i;
const CTA_HINT_PATTERN =
  /\b(call|schedule|calendar|book|meeting|demo|walkthrough|connect|chat|reply|let me know|available|time this week|next steps)\b|\?/i;

/**
 * Formats an AI-generated follow-up email with clean paragraph spacing,
 * greeting, body, call-to-action, signature, and accurate currency formatting.
 */
export function formatFollowUpEmail(params: {
  rawEmail: string;
  customerName: string;
  enteredBudget: string;
  currency: LeadCurrency;
}): string {
  const { rawEmail, customerName, enteredBudget, currency } = params;

  const cleaned = cleanAiTextArtifacts(rawEmail, { stripMarkdown: true });
  const currencyNormalized = normalizeBudgetCurrencyInText(
    cleaned,
    enteredBudget,
    currency
  );

  // Split into non-empty lines while preserving intentional paragraph breaks
  let paragraphs = currencyNormalized
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);

  // If the AI returned single-newline blocks, split greeting and signature lines cleanly
  if (paragraphs.length === 1) {
    const lines = paragraphs[0]
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);

    if (lines.length > 1) {
      const rebuilt: string[] = [];
      for (let i = 0; i < lines.length; i += 1) {
        const line = lines[i];
        if (i === 0 && GREETING_PATTERN.test(line)) {
          rebuilt.push(line);
        } else if (SIGNATURE_LINE_PATTERN.test(line)) {
          const rest = lines.slice(i).join("\n");
          rebuilt.push(rest);
          break;
        } else {
          rebuilt.push(line);
        }
      }
      paragraphs = rebuilt;
    }
  }

  // Preserve an optional "Subject: ..." header if present before the greeting
  let subjectLine: string | null = null;
  if (paragraphs.length > 0 && /^subject:\s*/i.test(paragraphs[0])) {
    const firstLines = paragraphs[0].split("\n").map((l) => l.trim()).filter(Boolean);
    subjectLine = firstLines[0] ?? null;
    if (firstLines.length > 1) {
      paragraphs = [firstLines.slice(1).join("\n"), ...paragraphs.slice(1)];
    } else {
      paragraphs = paragraphs.slice(1);
    }
  }

  // Separate inline greeting if merged with the first body sentence (e.g. "Hi Elena, Thanks...")
  if (paragraphs.length > 0) {
    const first = paragraphs[0];
    const inlineGreeting = first.match(
      /^((?:hi|hello|dear|hey)\s+[^,\n!?:]+[,:!])\s+([\s\S]+)$/i
    );
    if (inlineGreeting) {
      paragraphs = [inlineGreeting[1].trim(), inlineGreeting[2].trim(), ...paragraphs.slice(1)];
    }
  }

  // Ensure greeting exists
  const firstName = customerName.trim().split(/\s+/)[0] || "there";
  if (paragraphs.length === 0 || !GREETING_PATTERN.test(paragraphs[0])) {
    paragraphs.unshift(`Hi ${firstName},`);
  }

  // Separate inline signature if attached to the end of a paragraph
  const lastIndex = paragraphs.length - 1;
  if (lastIndex > 0) {
    const lastBlock = paragraphs[lastIndex];
    if (!SIGNATURE_LINE_PATTERN.test(lastBlock.split("\n")[0] ?? "")) {
      const inlineSig = lastBlock.match(SIGNATURE_INLINE_PATTERN);
      if (inlineSig && inlineSig.index !== undefined && inlineSig.index > 0) {
        const beforeSig = lastBlock.slice(0, inlineSig.index).trim();
        const sigHeading = `${inlineSig[1].trim()},`;
        const sigName = inlineSig[2].trim();
        paragraphs.splice(lastIndex, 1, beforeSig, `${sigHeading}\n${sigName}`);
      }
    }
  }

  // Detect whether a signature block already exists at the end
  const finalBlock = paragraphs[paragraphs.length - 1] ?? "";
  const finalFirstLine = finalBlock.split("\n")[0]?.trim() ?? "";
  const hasSignature =
    SIGNATURE_LINE_PATTERN.test(finalFirstLine) ||
    /^(best regards|warm regards|kind regards|regards|best|sincerely|cheers),/i.test(
      finalFirstLine
    );

  let signatureBlock = hasSignature ? paragraphs.pop()! : "Best regards,\nOpsCopilot AI Sales Team";

  // Ensure signature uses clean 2-line format if salutation & name were on one line
  const singleLineSigMatch = signatureBlock.match(
    /^(best regards|warm regards|kind regards|regards|best|sincerely|cheers),?\s+([^\n]+)$/i
  );
  if (singleLineSigMatch && !signatureBlock.includes("\n")) {
    signatureBlock = `${singleLineSigMatch[1].trim()},\n${singleLineSigMatch[2].trim()}`;
  }

  // Check body paragraphs (everything after greeting) for a call-to-action
  const bodyParagraphs = paragraphs.slice(1);
  const bodyText = bodyParagraphs.join("\n\n");
  if (!CTA_HINT_PATTERN.test(bodyText)) {
    bodyParagraphs.push(
      "Would you be open to a brief 15-minute call this week to review your requirements and next steps?"
    );
  }

  return [subjectLine, paragraphs[0], ...bodyParagraphs, signatureBlock]
    .filter((section): section is string => Boolean(section && section.trim().length > 0))
    .join("\n\n");
}
