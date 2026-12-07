import type { Metadata } from "next";
import { SupportView } from "@/components/views/support-view";
import { getSupportTickets } from "@/lib/services/operations-service";

export const metadata: Metadata = {
  title: "Customer Support | OpsCopilot AI",
  description: "Customer complaints, sentiment analysis, priority classification, and resolution tracking.",
};

export default function SupportPage() {
  const tickets = getSupportTickets();
  return <SupportView tickets={tickets} />;
}
