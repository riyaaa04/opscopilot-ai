export interface IntegrationEndpointConfig {
  id: "n8n" | "gemini" | "mongodb";
  label: string;
  description: string;
  envVarHint: string;
  configured: boolean;
  mode: "Sample Data Preview";
}

/**
 * Integration readiness metadata for future backend wiring.
 * No live external calls are executed in the current frontend-only preview.
 */
export const INTEGRATION_READINESS: IntegrationEndpointConfig[] = [
  {
    id: "n8n",
    label: "n8n Workflow Webhooks",
    description: "Event-driven orchestration for lead intake, invoice ingestion, and ticket routing.",
    envVarHint: "N8N_WEBHOOK_BASE_URL",
    configured: false,
    mode: "Sample Data Preview",
  },
  {
    id: "gemini",
    label: "Gemini Classification Engine",
    description: "Structured lead scoring, invoice anomaly checks, and support sentiment triage.",
    envVarHint: "GEMINI_API_KEY",
    configured: false,
    mode: "Sample Data Preview",
  },
  {
    id: "mongodb",
    label: "MongoDB Operations Store",
    description: "Persistent audit trail for leads, invoices, support cases, and workflow execution logs.",
    envVarHint: "MONGODB_URI",
    configured: false,
    mode: "Sample Data Preview",
  },
];

export interface N8nWebhookPayload<T = Record<string, unknown>> {
  workflowId: string;
  triggeredAt: string;
  source: "copilot-ui" | "scheduler" | "external-event";
  payload: T;
}
