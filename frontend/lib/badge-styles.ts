import type { BadgeTone } from "@/components/ui/badge";
import type {
  Department,
  ExecutionStatus,
  FollowUpStatus,
  InvoiceApprovalStatus,
  LeadPriority,
  LeadTemperature,
  TicketPriority,
  TicketResolutionStatus,
  TicketSentiment,
  WorkflowHealthItem,
} from "@/types/operations";

export const DEPARTMENT_TONE: Record<Department, BadgeTone> = {
  Sales: "blue",
  Finance: "indigo",
  Support: "purple",
};

export const EXECUTION_STATUS_TONE: Record<ExecutionStatus, BadgeTone> = {
  Success: "emerald",
  Warning: "amber",
  Failed: "rose",
};

export const WORKFLOW_HEALTH_TONE: Record<WorkflowHealthItem["status"], BadgeTone> = {
  Active: "emerald",
  Attention: "amber",
  Standby: "slate",
};

export const LEAD_TEMPERATURE_TONE: Record<LeadTemperature, BadgeTone> = {
  Hot: "rose",
  Warm: "amber",
  Cold: "blue",
};

export const LEAD_PRIORITY_TONE: Record<LeadPriority, BadgeTone> = {
  Critical: "purple",
  High: "blue",
  Medium: "slate",
  Low: "slate",
};

export const FOLLOW_UP_TONE: Record<FollowUpStatus, BadgeTone> = {
  "Follow-Up Required": "rose",
  "Qualified Call Booked": "emerald",
  "Sequence Active": "blue",
  Scheduled: "indigo",
  "Awaiting Reply": "amber",
  Replied: "purple",
  "Nurture Queue": "slate",
  Completed: "emerald",
};

export const INVOICE_STATUS_TONE: Record<InvoiceApprovalStatus, BadgeTone> = {
  Approved: "emerald",
  "Auto-Matched": "blue",
  "Pending Review": "amber",
  Flagged: "rose",
};

export const TICKET_SENTIMENT_TONE: Record<TicketSentiment, BadgeTone> = {
  Positive: "emerald",
  Neutral: "slate",
  Negative: "amber",
  Urgent: "rose",
};

export const TICKET_PRIORITY_TONE: Record<TicketPriority, BadgeTone> = {
  "P1 - Critical": "rose",
  "P2 - High": "amber",
  "P3 - Medium": "blue",
  "P4 - Low": "slate",
};

export const TICKET_RESOLUTION_TONE: Record<TicketResolutionStatus, BadgeTone> = {
  Resolved: "emerald",
  "Auto-Triaged": "purple",
  "In Progress": "blue",
  Escalated: "rose",
};
