import type { Metadata } from "next";
import { HistoryView } from "@/components/views/history-view";
import { getAutomationLogs } from "@/lib/services/operations-service";

export const metadata: Metadata = {
  title: "Automation History | OpsCopilot AI",
  description: "Workflow execution logs, execution times, status badges, and result summaries.",
};

export default function HistoryPage() {
  const logs = getAutomationLogs();
  return <HistoryView logs={logs} />;
}
