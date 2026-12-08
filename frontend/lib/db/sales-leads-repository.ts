import { ObjectId, type Db, type WithId } from "mongodb";
import { getMongoDatabase, isMongoConfigured } from "@/lib/db/mongodb";
import {
  deriveDefaultFollowUpStatus,
  isFollowUpRequired,
  mapTemperatureToInternalPriority,
  parseBudgetAmount,
} from "@/lib/sales/scoring-rubric";
import type {
  EmailSendStatus,
  FollowUpStatus,
  LeadCurrency,
  LeadReplyAnalysis,
  LeadScoreBreakdownItem,
  LeadTemperature,
  N8nLeadQualificationResponse,
  ReplyDraftStatus,
  SalesLead,
} from "@/types/operations";

const COLLECTION_NAME = "sales_leads";

const ALLOWED_FOLLOW_UP_STATUSES = new Set<FollowUpStatus>([
  "Follow-Up Required",
  "Scheduled",
  "Sequence Active",
  "Awaiting Reply",
  "Replied",
  "Qualified Call Booked",
  "Nurture Queue",
  "Completed",
]);

const globalForIndexes = globalThis as typeof globalThis & {
  __opsCopilotSalesIndexesPromise?: Promise<void>;
};

async function ensureSalesLeadsIndexes(db: Db): Promise<void> {
  if (!globalForIndexes.__opsCopilotSalesIndexesPromise) {
    globalForIndexes.__opsCopilotSalesIndexesPromise = db
      .collection(COLLECTION_NAME)
      .createIndex(
        { gmailThreadId: 1 },
        { sparse: true, background: true, name: "idx_sales_leads_gmailThreadId_sparse" }
      )
      .then(() => undefined)
      .catch((error) => {
        globalForIndexes.__opsCopilotSalesIndexesPromise = undefined;
        throw error;
      });
  }
  await globalForIndexes.__opsCopilotSalesIndexesPromise;
}

interface SalesLeadDocument {
  customerName: string;
  email: string;
  company: string;
  budget: string;
  budgetNumeric: number;
  currency?: LeadCurrency | string;
  requirements: string;
  enquiryMessage: string;
  leadScore: number;
  priority: LeadTemperature;
  scoreBreakdown?: LeadScoreBreakdownItem[];
  reasoning: string;
  suggestedAction: string;
  generatedReply: string;
  followUpStatus: FollowUpStatus;
  requiresFollowUp: boolean;
  emailStatus?: EmailSendStatus;
  gmailMessageId?: string;
  gmailThreadId?: string;
  emailSentAt?: string;
  lastEmailSubject?: string;
  lastEmailError?: string;
  repliedAt?: string;
  lastReplyMessageId?: string;
  lastReplySnippet?: string;
  lastReplyFrom?: string;
  replyAnalysis?: LeadReplyAnalysis;
  source: string;
  createdAt: string;
  updatedAt: string;
}

function readString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function normalizeTemperature(
  rawPriority: unknown,
  score: number
): LeadTemperature {
  if (typeof rawPriority === "string") {
    const normalized = rawPriority.trim().toLowerCase();
    if (normalized === "hot") return "Hot";
    if (normalized === "warm") return "Warm";
    if (normalized === "cold") return "Cold";
  }
  if (score >= 80) return "Hot";
  if (score >= 50) return "Warm";
  return "Cold";
}

function normalizeFollowUpStatus(
  rawStatus: unknown,
  temperature: LeadTemperature
): FollowUpStatus {
  if (
    typeof rawStatus === "string" &&
    ALLOWED_FOLLOW_UP_STATUSES.has(rawStatus as FollowUpStatus)
  ) {
    return rawStatus as FollowUpStatus;
  }
  return deriveDefaultFollowUpStatus(temperature);
}

function combineSections(sections: Array<{ label: string; value: string }>): string {
  return sections
    .filter((s) => s.value.length > 0)
    .map((s) => `${s.label}: ${s.value}`)
    .join("\n\n");
}

function mapReplyAnalysis(raw: unknown): LeadReplyAnalysis | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return undefined;
  }
  const obj = raw as Record<string, unknown>;
  const intent = readString(obj.intent);
  const sentiment = readString(obj.sentiment);
  const buyingIntent = readString(obj.buyingIntent);
  const intentExplanation = readString(obj.intentExplanation);
  const recommendedAction = readString(obj.recommendedAction);
  const responseSubject = readString(obj.responseSubject);
  const responseBody = readString(obj.responseBody);

  if (
    !intent ||
    !sentiment ||
    !buyingIntent ||
    !intentExplanation ||
    !recommendedAction ||
    !responseSubject ||
    !responseBody
  ) {
    return undefined;
  }

  const draftStatusRaw = readString(obj.draftStatus);
  const draftStatus: ReplyDraftStatus =
    draftStatusRaw === "Approved & Sent" || draftStatusRaw === "Failed"
      ? draftStatusRaw
      : "Pending Approval";

  return {
    intent,
    sentiment,
    buyingIntent,
    intentExplanation,
    recommendedAction,
    responseSubject,
    responseBody,
    draftStatus,
    analyzedAt: readString(obj.analyzedAt) || new Date().toISOString(),
    sourceMessageId: readString(obj.sourceMessageId) || undefined,
    responseSentAt: readString(obj.responseSentAt) || undefined,
    responseGmailMessageId: readString(obj.responseGmailMessageId) || undefined,
    responseGmailThreadId: readString(obj.responseGmailThreadId) || undefined,
    responseError: readString(obj.responseError) || undefined,
  };
}

function mapDocumentToSalesLead(doc: WithId<Record<string, unknown>>): SalesLead {
  const rawScore = Number(doc.leadScore ?? doc.qualificationScore ?? 0);
  const qualificationScore = Number.isFinite(rawScore)
    ? Math.min(100, Math.max(0, rawScore))
    : 0;

  const temperature = normalizeTemperature(
    doc.priority ?? doc.leadCategory ?? doc.temperature,
    qualificationScore
  );

  const followUpStatus = normalizeFollowUpStatus(doc.followUpStatus, temperature);

  const budgetRaw =
    typeof doc.budget === "string"
      ? doc.budget.trim()
      : doc.budget !== undefined && doc.budget !== null
        ? String(doc.budget)
        : "";

  const budgetNumeric =
    typeof doc.budgetNumeric === "number" && Number.isFinite(doc.budgetNumeric)
      ? doc.budgetNumeric
      : parseBudgetAmount(budgetRaw);

  const reasoning =
    readString(doc.reasoning) ||
    combineSections([
      { label: "Budget Analysis", value: readString(doc.budgetAnalysis) },
      { label: "Business Problem", value: readString(doc.businessProblem) },
    ]) ||
    readString(doc.aiQualificationResult) ||
    "Qualified via AI workflow";

  const suggestedAction =
    readString(doc.suggestedAction) ||
    combineSections([
      { label: "Recommended Solution", value: readString(doc.recommendedSolution) },
      { label: "Next Action", value: readString(doc.nextAction) },
    ]);

  const generatedReply =
    readString(doc.generatedReply) || readString(doc.followUpEmail);

  const fallbackTimestamp = doc._id.getTimestamp().toISOString();
  const createdAt = readString(doc.createdAt) || fallbackTimestamp;
  const lastUpdated =
    readString(doc.updatedAt) || readString(doc.lastUpdated) || createdAt;

  const requiresFollowUp =
    typeof doc.requiresFollowUp === "boolean"
      ? doc.requiresFollowUp
      : isFollowUpRequired({ followUpStatus, temperature });

  const currencyRaw = readString(doc.currency).toUpperCase();
  const currency =
    currencyRaw === "INR" || currencyRaw === "USD" ? currencyRaw : undefined;

  const scoreBreakdown = Array.isArray(doc.scoreBreakdown)
    ? (doc.scoreBreakdown.filter(
        (item): item is LeadScoreBreakdownItem =>
          Boolean(item) &&
          typeof item === "object" &&
          typeof (item as LeadScoreBreakdownItem).label === "string" &&
          typeof (item as LeadScoreBreakdownItem).score === "number" &&
          typeof (item as LeadScoreBreakdownItem).maxScore === "number"
      ))
    : undefined;

  const emailStatusRaw = readString(doc.emailStatus);
  const emailStatus: EmailSendStatus =
    emailStatusRaw === "Sent" || emailStatusRaw === "Failed"
      ? emailStatusRaw
      : "Not Sent";

  return {
    id: doc._id.toHexString(),
    name: readString(doc.customerName) || readString(doc.name) || "Unnamed Lead",
    company: readString(doc.company) || "Unknown Company",
    email: readString(doc.email),
    budget: budgetNumeric,
    currency,
    budgetDisplay: budgetRaw || undefined,
    priority: mapTemperatureToInternalPriority(temperature),
    temperature,
    requirements: readString(doc.requirements) || undefined,
    enquiryMessage: readString(doc.enquiryMessage) || undefined,
    aiQualificationResult: reasoning,
    qualificationScore,
    scoreBreakdown: scoreBreakdown && scoreBreakdown.length > 0 ? scoreBreakdown : undefined,
    reasoning,
    suggestedAction: suggestedAction || undefined,
    generatedReply: generatedReply || undefined,
    followUpStatus,
    requiresFollowUp,
    emailStatus,
    gmailMessageId: readString(doc.gmailMessageId) || undefined,
    gmailThreadId: readString(doc.gmailThreadId) || undefined,
    emailSentAt: readString(doc.emailSentAt) || undefined,
    lastEmailSubject: readString(doc.lastEmailSubject) || undefined,
    lastEmailError: readString(doc.lastEmailError) || undefined,
    repliedAt: readString(doc.repliedAt) || undefined,
    lastReplyMessageId: readString(doc.lastReplyMessageId) || undefined,
    lastReplySnippet: readString(doc.lastReplySnippet) || undefined,
    lastReplyFrom: readString(doc.lastReplyFrom) || undefined,
    replyAnalysis: mapReplyAnalysis(doc.replyAnalysis),
    source: readString(doc.source) || "n8n AI Workflow",
    dataSource: "live",
    lastUpdated,
    createdAt,
  };
}

export async function listStoredSalesLeads(): Promise<{
  leads: SalesLead[];
  databaseConfigured: boolean;
  error?: string;
}> {
  if (!isMongoConfigured()) {
    return {
      leads: [],
      databaseConfigured: false,
    };
  }

  try {
    const db = await getMongoDatabase();
    const docs = await db
      .collection<Record<string, unknown>>(COLLECTION_NAME)
      .find({})
      .sort({ createdAt: -1, _id: -1 })
      .limit(100)
      .toArray();

    return {
      leads: docs.map(mapDocumentToSalesLead),
      databaseConfigured: true,
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to query MongoDB.";
    return {
      leads: [],
      databaseConfigured: true,
      error: message,
    };
  }
}

export async function createStoredSalesLead(params: {
  qualification: N8nLeadQualificationResponse;
  enquiryMessage?: string;
}): Promise<SalesLead> {
  const { qualification, enquiryMessage = "" } = params;
  const db = await getMongoDatabase();
  const now = new Date().toISOString();
  const followUpStatus = deriveDefaultFollowUpStatus(qualification.priority);
  const requiresFollowUp = isFollowUpRequired({
    followUpStatus,
    temperature: qualification.priority,
  });

  const doc: SalesLeadDocument = {
    customerName: qualification.customerName.trim(),
    email: qualification.email.trim().toLowerCase(),
    company: qualification.company.trim(),
    budget: qualification.budget.trim(),
    budgetNumeric: parseBudgetAmount(qualification.budget),
    currency: qualification.currency || "INR",
    requirements: qualification.requirements.trim(),
    enquiryMessage: enquiryMessage.trim(),
    leadScore: qualification.leadScore,
    priority: qualification.priority,
    ...(qualification.scoreBreakdown && qualification.scoreBreakdown.length > 0
      ? { scoreBreakdown: qualification.scoreBreakdown }
      : {}),
    reasoning: qualification.reasoning.trim(),
    suggestedAction: qualification.suggestedAction.trim(),
    generatedReply: qualification.generatedReply.trim(),
    followUpStatus,
    requiresFollowUp,
    source: "n8n AI Workflow",
    createdAt: now,
    updatedAt: now,
  };

  const result = await db
    .collection<SalesLeadDocument>(COLLECTION_NAME)
    .insertOne(doc);

  return mapDocumentToSalesLead({
    _id: result.insertedId,
    ...doc,
  });
}

export async function updateStoredSalesLeadFollowUp(
  id: string,
  followUpStatus: FollowUpStatus
): Promise<SalesLead | null> {
  if (!ObjectId.isValid(id)) {
    throw new Error("Invalid lead identifier.");
  }

  const db = await getMongoDatabase();
  const now = new Date().toISOString();
  const collection = db.collection<Record<string, unknown>>(COLLECTION_NAME);
  const existing = await collection.findOne({ _id: new ObjectId(id) });

  if (!existing) {
    return null;
  }

  const existingScore = Number(existing.leadScore ?? existing.qualificationScore ?? 0);
  const existingTemp = normalizeTemperature(
    existing.priority ?? existing.leadCategory ?? existing.temperature,
    Number.isFinite(existingScore) ? existingScore : 0
  );

  const requiresFollowUp = isFollowUpRequired({
    followUpStatus,
    temperature: existingTemp,
  });

  const updated = await collection.findOneAndUpdate(
    { _id: new ObjectId(id) },
    {
      $set: {
        followUpStatus,
        requiresFollowUp,
        updatedAt: now,
      },
    },
    { returnDocument: "after" }
  );

  return updated ? mapDocumentToSalesLead(updated) : null;
}

export async function findStoredSalesLeadById(
  id: string
): Promise<SalesLead | null> {
  if (!ObjectId.isValid(id)) {
    throw new Error("Invalid lead identifier.");
  }

  const db = await getMongoDatabase();
  const doc = await db
    .collection<Record<string, unknown>>(COLLECTION_NAME)
    .findOne({ _id: new ObjectId(id) });

  return doc ? mapDocumentToSalesLead(doc) : null;
}

export async function recordStoredFollowUpEmailSent(params: {
  id: string;
  gmailMessageId: string;
  gmailThreadId: string;
  emailSentAt: string;
  subject: string;
}): Promise<SalesLead | null> {
  const { id, gmailMessageId, gmailThreadId, emailSentAt, subject } = params;
  if (!ObjectId.isValid(id)) {
    throw new Error("Invalid lead identifier.");
  }

  const db = await getMongoDatabase();
  await ensureSalesLeadsIndexes(db);
  const now = new Date().toISOString();
  const collection = db.collection<Record<string, unknown>>(COLLECTION_NAME);
  const existing = await collection.findOne({ _id: new ObjectId(id) });

  if (!existing) {
    return null;
  }

  const existingScore = Number(existing.leadScore ?? existing.qualificationScore ?? 0);
  const existingTemp = normalizeTemperature(
    existing.priority ?? existing.leadCategory ?? existing.temperature,
    Number.isFinite(existingScore) ? existingScore : 0
  );

  const nextFollowUpStatus: FollowUpStatus = "Awaiting Reply";
  const requiresFollowUp = isFollowUpRequired({
    followUpStatus: nextFollowUpStatus,
    temperature: existingTemp,
  });

  const updated = await collection.findOneAndUpdate(
    { _id: new ObjectId(id) },
    {
      $set: {
        emailStatus: "Sent",
        gmailMessageId: gmailMessageId.trim(),
        gmailThreadId: gmailThreadId.trim(),
        emailSentAt,
        lastEmailSubject: subject.trim(),
        followUpStatus: nextFollowUpStatus,
        requiresFollowUp,
        updatedAt: now,
      },
      $unset: {
        lastEmailError: "",
      },
    },
    { returnDocument: "after" }
  );

  return updated ? mapDocumentToSalesLead(updated) : null;
}

export type RecordLeadReplyResult =
  | { status: "not_found" }
  | { status: "ignored_outbound_echo"; leadId: string }
  | { status: "duplicate"; lead: SalesLead }
  | { status: "updated"; lead: SalesLead };

export async function recordStoredLeadReplyByThreadId(params: {
  threadId: string;
  messageId?: string;
  from?: string;
  subject?: string;
  snippet?: string;
  receivedAt?: string;
}): Promise<RecordLeadReplyResult> {
  const threadId = params.threadId.trim();
  const messageId = params.messageId?.trim() || "";
  const from = params.from?.trim() || "";
  const snippet = params.snippet?.trim() || "";
  const receivedAt = params.receivedAt?.trim() || new Date().toISOString();

  const db = await getMongoDatabase();
  await ensureSalesLeadsIndexes(db);
  const collection = db.collection<Record<string, unknown>>(COLLECTION_NAME);

  const existing = await collection.findOne({ gmailThreadId: threadId });
  if (!existing) {
    return { status: "not_found" };
  }

  const storedMessageId = readString(existing.gmailMessageId);
  if (messageId && storedMessageId && messageId === storedMessageId) {
    return {
      status: "ignored_outbound_echo",
      leadId: existing._id.toHexString(),
    };
  }

  const storedLastReplyMessageId = readString(existing.lastReplyMessageId);
  if (messageId && storedLastReplyMessageId && messageId === storedLastReplyMessageId) {
    return {
      status: "duplicate",
      lead: mapDocumentToSalesLead(existing),
    };
  }

  const now = new Date().toISOString();
  const setFields: Record<string, unknown> = {
    followUpStatus: "Replied" satisfies FollowUpStatus,
    requiresFollowUp: true,
    repliedAt: receivedAt,
    updatedAt: now,
  };

  if (messageId) {
    setFields.lastReplyMessageId = messageId;
  }
  if (snippet) {
    setFields.lastReplySnippet = snippet.slice(0, 1000);
  }
  if (from) {
    setFields.lastReplyFrom = from;
  }

  const filter: Record<string, unknown> = { _id: existing._id };
  if (messageId) {
    filter.lastReplyMessageId = { $ne: messageId };
  }

  const updated = await collection.findOneAndUpdate(
    filter,
    { $set: setFields },
    { returnDocument: "after" }
  );

  if (!updated) {
    const latest = await collection.findOne({ _id: existing._id });
    if (latest) {
      return {
        status: "duplicate",
        lead: mapDocumentToSalesLead(latest),
      };
    }
    return { status: "not_found" };
  }

  return {
    status: "updated",
    lead: mapDocumentToSalesLead(updated),
  };
}

export async function recordStoredFollowUpEmailFailed(params: {
  id: string;
  errorMessage: string;
  subject?: string;
}): Promise<void> {
  const { id, errorMessage, subject } = params;
  if (!ObjectId.isValid(id)) {
    return;
  }

  const db = await getMongoDatabase();
  const now = new Date().toISOString();
  const collection = db.collection<Record<string, unknown>>(COLLECTION_NAME);

  await collection.updateOne(
    { _id: new ObjectId(id) },
    {
      $set: {
        emailStatus: "Failed",
        lastEmailError: errorMessage.trim().slice(0, 300),
        ...(subject ? { lastEmailSubject: subject.trim() } : {}),
        updatedAt: now,
      },
    }
  );
}

export async function recordStoredLeadReplyAnalysisByThreadId(params: {
  threadId: string;
  messageId?: string;
  from?: string;
  snippet?: string;
  receivedAt?: string;
  analysis: {
    intent: string;
    sentiment: string;
    buyingIntent: string;
    intentExplanation: string;
    recommendedAction: string;
    responseSubject: string;
    responseBody: string;
  };
}): Promise<RecordLeadReplyResult> {
  const threadId = params.threadId.trim();
  const messageId = params.messageId?.trim() || "";
  const from = params.from?.trim() || "";
  const snippet = params.snippet?.trim() || "";
  const receivedAt = params.receivedAt?.trim() || new Date().toISOString();

  const db = await getMongoDatabase();
  await ensureSalesLeadsIndexes(db);
  const collection = db.collection<Record<string, unknown>>(COLLECTION_NAME);

  const existing = await collection.findOne({ gmailThreadId: threadId });
  if (!existing) {
    return { status: "not_found" };
  }

  const existingReplyAnalysis = mapReplyAnalysis(existing.replyAnalysis);
  const storedInitialMessageId = readString(existing.gmailMessageId);
  const storedResponseMessageId = existingReplyAnalysis?.responseGmailMessageId;

  if (
    messageId &&
    ((storedInitialMessageId && messageId === storedInitialMessageId) ||
      (storedResponseMessageId && messageId === storedResponseMessageId))
  ) {
    return {
      status: "ignored_outbound_echo",
      leadId: existing._id.toHexString(),
    };
  }

  const storedSourceMessageId = existingReplyAnalysis?.sourceMessageId;
  const storedLastReplyMessageId = readString(existing.lastReplyMessageId);

  if (
    (messageId &&
      ((storedSourceMessageId && messageId === storedSourceMessageId) ||
        (storedLastReplyMessageId &&
          messageId === storedLastReplyMessageId &&
          existingReplyAnalysis))) ||
    (existingReplyAnalysis?.draftStatus === "Approved & Sent" &&
      (!messageId || messageId === storedLastReplyMessageId))
  ) {
    return {
      status: "duplicate",
      lead: mapDocumentToSalesLead(existing),
    };
  }

  const now = new Date().toISOString();
  const replyAnalysis: LeadReplyAnalysis = {
    intent: params.analysis.intent.trim(),
    sentiment: params.analysis.sentiment.trim(),
    buyingIntent: params.analysis.buyingIntent.trim(),
    intentExplanation: params.analysis.intentExplanation.trim(),
    recommendedAction: params.analysis.recommendedAction.trim(),
    responseSubject: params.analysis.responseSubject.trim(),
    responseBody: params.analysis.responseBody.trim(),
    draftStatus: "Pending Approval",
    analyzedAt: now,
    ...(messageId ? { sourceMessageId: messageId } : {}),
  };

  const setFields: Record<string, unknown> = {
    replyAnalysis,
    followUpStatus: "Replied" satisfies FollowUpStatus,
    requiresFollowUp: true,
    repliedAt: readString(existing.repliedAt) && !messageId ? readString(existing.repliedAt) : receivedAt,
    updatedAt: now,
  };

  if (messageId) {
    setFields.lastReplyMessageId = messageId;
  }
  if (snippet) {
    setFields.lastReplySnippet = snippet.slice(0, 1000);
  }
  if (from) {
    setFields.lastReplyFrom = from;
  }

  const filter: Record<string, unknown> = { _id: existing._id };
  if (messageId) {
    filter["replyAnalysis.sourceMessageId"] = { $ne: messageId };
  } else {
    filter["replyAnalysis.draftStatus"] = { $ne: "Approved & Sent" };
  }

  const updated = await collection.findOneAndUpdate(
    filter,
    { $set: setFields },
    { returnDocument: "after" }
  );

  if (!updated) {
    const latest = await collection.findOne({ _id: existing._id });
    if (latest) {
      return {
        status: "duplicate",
        lead: mapDocumentToSalesLead(latest),
      };
    }
    return { status: "not_found" };
  }

  return {
    status: "updated",
    lead: mapDocumentToSalesLead(updated),
  };
}

export async function recordStoredReplyResponseSent(params: {
  id: string;
  responseGmailMessageId: string;
  responseGmailThreadId: string;
  responseSentAt: string;
  subject: string;
  message: string;
}): Promise<SalesLead | null> {
  const {
    id,
    responseGmailMessageId,
    responseGmailThreadId,
    responseSentAt,
    subject,
    message,
  } = params;

  if (!ObjectId.isValid(id)) {
    throw new Error("Invalid lead identifier.");
  }

  const db = await getMongoDatabase();
  const now = new Date().toISOString();
  const collection = db.collection<Record<string, unknown>>(COLLECTION_NAME);
  const existing = await collection.findOne({ _id: new ObjectId(id) });

  if (!existing) {
    return null;
  }

  const existingScore = Number(existing.leadScore ?? existing.qualificationScore ?? 0);
  const existingTemp = normalizeTemperature(
    existing.priority ?? existing.leadCategory ?? existing.temperature,
    Number.isFinite(existingScore) ? existingScore : 0
  );

  const nextFollowUpStatus: FollowUpStatus = "Awaiting Reply";
  const requiresFollowUp = isFollowUpRequired({
    followUpStatus: nextFollowUpStatus,
    temperature: existingTemp,
  });

  const updated = await collection.findOneAndUpdate(
    { _id: new ObjectId(id) },
    {
      $set: {
        "replyAnalysis.draftStatus": "Approved & Sent" satisfies ReplyDraftStatus,
        "replyAnalysis.responseSubject": subject.trim(),
        "replyAnalysis.responseBody": message.trim(),
        "replyAnalysis.responseSentAt": responseSentAt,
        "replyAnalysis.responseGmailMessageId": responseGmailMessageId.trim(),
        "replyAnalysis.responseGmailThreadId": responseGmailThreadId.trim(),
        followUpStatus: nextFollowUpStatus,
        requiresFollowUp,
        updatedAt: now,
      },
      $unset: {
        "replyAnalysis.responseError": "",
      },
    },
    { returnDocument: "after" }
  );

  return updated ? mapDocumentToSalesLead(updated) : null;
}

export async function recordStoredReplyResponseFailed(params: {
  id: string;
  errorMessage: string;
}): Promise<void> {
  const { id, errorMessage } = params;
  if (!ObjectId.isValid(id)) {
    return;
  }

  const db = await getMongoDatabase();
  const now = new Date().toISOString();
  const collection = db.collection<Record<string, unknown>>(COLLECTION_NAME);
  const existing = await collection.findOne({ _id: new ObjectId(id) });

  if (!existing || !existing.replyAnalysis) {
    return;
  }

  await collection.updateOne(
    { _id: new ObjectId(id) },
    {
      $set: {
        "replyAnalysis.draftStatus": "Failed" satisfies ReplyDraftStatus,
        "replyAnalysis.responseError": errorMessage.trim().slice(0, 300),
        updatedAt: now,
      },
    }
  );
}
