export type Department = "Sales" | "Finance" | "Support";

export type LeadTemperature = "Hot" | "Warm" | "Cold";

export type LeadPriority = "Critical" | "High" | "Medium" | "Low";

export type FollowUpStatus =
  | "Follow-Up Required"
  | "Scheduled"
  | "Sequence Active"
  | "Awaiting Reply"
  | "Replied"
  | "Qualified Call Booked"
  | "Nurture Queue"
  | "Completed";

export type LeadDataSource = "live" | "sample";

export type LeadCurrency = "INR" | "USD";

export type EmailSendStatus = "Not Sent" | "Sent" | "Failed";

export type ReplyDraftStatus = "Pending Approval" | "Approved & Sent" | "Failed";

export interface LeadReplyAnalysis {
  intent: string;
  sentiment: string;
  buyingIntent: string;
  intentExplanation: string;
  recommendedAction: string;
  responseSubject: string;
  responseBody: string;
  draftStatus: ReplyDraftStatus;
  analyzedAt: string;
  sourceMessageId?: string;
  responseSentAt?: string;
  responseGmailMessageId?: string;
  responseGmailThreadId?: string;
  responseError?: string;
}

export type ScoringCriterionKey =
  | "budgetFit"
  | "problemClarity"
  | "productRelevance"
  | "purchaseIntent"
  | "companyContext";

export interface LeadScoreBreakdownItem {
  key: ScoringCriterionKey;
  label: string;
  score: number;
  maxScore: number;
  explanation: string;
}

export interface SalesLead {
  id: string;
  name: string;
  company: string;
  email: string;
  budget: number;
  currency?: LeadCurrency | string;
  budgetDisplay?: string;
  priority: LeadPriority;
  temperature: LeadTemperature;
  requirements?: string;
  enquiryMessage?: string;
  aiQualificationResult: string;
  qualificationScore: number;
  scoreBreakdown?: LeadScoreBreakdownItem[];
  reasoning?: string;
  suggestedAction?: string;
  generatedReply?: string;
  followUpStatus: FollowUpStatus;
  requiresFollowUp?: boolean;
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
  dataSource?: LeadDataSource;
  lastUpdated: string;
  createdAt?: string;
}

export interface LeadSubmissionInput {
  customerName: string;
  email: string;
  company: string;
  budget: string;
  currency: LeadCurrency;
  productInterested: string;
  enquiryMessage: string;
}

export interface N8nLeadQualificationResponse {
  customerName: string;
  email: string;
  company: string;
  budget: string;
  currency?: LeadCurrency;
  requirements: string;
  leadScore: number;
  priority: LeadTemperature;
  scoreBreakdown?: LeadScoreBreakdownItem[];
  reasoning: string;
  suggestedAction: string;
  generatedReply: string;
}

export type InvoiceApprovalStatus =
  | "Approved"
  | "Pending Review"
  | "Flagged"
  | "Auto-Matched";

export interface FinanceInvoice {
  id: string;
  vendor: string;
  vendorCategory: string;
  invoiceNumber: string;
  amount: number;
  currency: string;
  date: string;
  dueDate: string;
  approvalStatus: InvoiceApprovalStatus;
  isDuplicate: boolean;
  duplicateReference?: string;
  duplicateReason?: string;
  costCenter: string;
}

export type TicketSentiment = "Positive" | "Neutral" | "Negative" | "Urgent";

export type TicketPriority = "P1 - Critical" | "P2 - High" | "P3 - Medium" | "P4 - Low";

export type TicketResolutionStatus =
  | "Resolved"
  | "In Progress"
  | "Escalated"
  | "Auto-Triaged";

export interface SupportTicket {
  id: string;
  ticketCode: string;
  customerName: string;
  customerCompany: string;
  subject: string;
  complaintSummary: string;
  sentiment: TicketSentiment;
  priority: TicketPriority;
  assignedDepartment: string;
  resolutionStatus: TicketResolutionStatus;
  createdAt: string;
  responseTimeMinutes: number;
}

export type ExecutionStatus = "Success" | "Warning" | "Failed";

export interface AutomationExecutionLog {
  id: string;
  runId: string;
  workflowName: string;
  department: Department;
  triggerSource: "n8n Webhook" | "Scheduled Batch" | "Manual Trigger" | "Email Parser";
  executedAt: string;
  durationMs: number;
  status: ExecutionStatus;
  resultSummary: string;
  recordsProcessed: number;
}

export interface ActivityTimelinePoint {
  date: string;
  sales: number;
  finance: number;
  support: number;
  hoursSaved: number;
}

export interface DepartmentStat {
  department: Department;
  automatedTasks: number;
  successRate: number;
  hoursSaved: number;
  avgCycleTime: string;
}

export interface WorkflowHealthItem {
  id: string;
  name: string;
  department: Department;
  pipeline: string;
  status: "Active" | "Attention" | "Standby";
  lastRunLabel: string;
  successRate: number;
}

export interface OverviewMetrics {
  totalLeadsProcessed: number;
  leadsDeltaLabel: string;
  invoicesProcessed: number;
  invoicesDeltaLabel: string;
  supportTicketsResolved: number;
  supportDeltaLabel: string;
  estimatedHoursSaved: number;
  hoursDeltaLabel: string;
}

export interface OverviewDashboardData {
  metrics: OverviewMetrics;
  activitySeries: ActivityTimelinePoint[];
  departmentStats: DepartmentStat[];
  recentActivities: AutomationExecutionLog[];
  workflowHealth: WorkflowHealthItem[];
}
