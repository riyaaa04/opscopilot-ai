import {
  SAMPLE_ACTIVITY_SERIES,
  SAMPLE_AUTOMATION_LOGS,
  SAMPLE_DEPARTMENT_STATS,
  SAMPLE_FINANCE_INVOICES,
  SAMPLE_OVERVIEW_METRICS,
  SAMPLE_SALES_LEADS,
  SAMPLE_SUPPORT_TICKETS,
  SAMPLE_WORKFLOW_HEALTH,
} from "@/lib/mock-data";
import type {
  AutomationExecutionLog,
  FinanceInvoice,
  OverviewDashboardData,
  SalesLead,
  SupportTicket,
} from "@/types/operations";

/**
 * Operations data service layer.
 * Currently backed by static sample data for the UI preview.
 * Future integration points:
 * - MongoDB collections (`leads`, `invoices`, `support_tickets`, `execution_logs`)
 * - n8n webhook triggers for workflow execution
 * - Gemini API classification/summarization pipelines
 */
export function getOverviewDashboardData(): OverviewDashboardData {
  return {
    metrics: SAMPLE_OVERVIEW_METRICS,
    activitySeries: SAMPLE_ACTIVITY_SERIES,
    departmentStats: SAMPLE_DEPARTMENT_STATS,
    recentActivities: SAMPLE_AUTOMATION_LOGS.slice(0, 5),
    workflowHealth: SAMPLE_WORKFLOW_HEALTH,
  };
}

export function getSalesLeads(): SalesLead[] {
  return SAMPLE_SALES_LEADS;
}

export function getFinanceInvoices(): FinanceInvoice[] {
  return SAMPLE_FINANCE_INVOICES;
}

export function getSupportTickets(): SupportTicket[] {
  return SAMPLE_SUPPORT_TICKETS;
}

export function getAutomationLogs(): AutomationExecutionLog[] {
  return SAMPLE_AUTOMATION_LOGS;
}
