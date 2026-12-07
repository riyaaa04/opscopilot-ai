import type { Metadata } from "next";
import { SalesView } from "@/components/views/sales-view";
import { getSalesLeads } from "@/lib/services/operations-service";

export const metadata: Metadata = {
  title: "Sales Automation | OpsCopilot AI",
  description:
    "AI-powered inbound lead qualification, rule-based scoring, and MongoDB pipeline management.",
};

export default function SalesPage() {
  const sampleLeads = getSalesLeads();
  return <SalesView sampleLeads={sampleLeads} />;
}
