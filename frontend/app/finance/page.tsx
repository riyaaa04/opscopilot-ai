import type { Metadata } from "next";
import { FinanceView } from "@/components/views/finance-view";
import { getFinanceInvoices } from "@/lib/services/operations-service";

export const metadata: Metadata = {
  title: "Finance Automation | OpsCopilot AI",
  description: "Invoice processing, approval status, and duplicate invoice detection.",
};

export default function FinancePage() {
  const invoices = getFinanceInvoices();
  return <FinanceView invoices={invoices} />;
}
