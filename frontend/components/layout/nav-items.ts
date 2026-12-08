import {
  FileSpreadsheet,
  History,
  LayoutDashboard,
  LifeBuoy,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  description: string;
}

export const SIDEBAR_NAV_ITEMS: NavItem[] = [
  {
    label: "Overview",
    href: "/overview",
    icon: LayoutDashboard,
    description: "Cross-department automation metrics & health",
  },
  {
    label: "Sales Automation",
    href: "/sales",
    icon: TrendingUp,
    description: "Lead qualification, scoring & follow-up queues",
  },
  {
    label: "Finance Automation",
    href: "/finance",
    icon: FileSpreadsheet,
    description: "AP invoice intake, approvals & duplicate checks",
  },
  {
    label: "Customer Support",
    href: "/support",
    icon: LifeBuoy,
    description: "Ticket sentiment, priority & department routing",
  },
  {
    label: "Automation History",
    href: "/history",
    icon: History,
    description: "Workflow execution logs & result summaries",
  },
];
