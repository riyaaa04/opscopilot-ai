"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronRight,
  Cpu,
  Database,
  Menu,
  Sparkles,
  Webhook,
  X,
} from "lucide-react";
import { INTEGRATION_READINESS } from "@/lib/integrations/config";
import { SIDEBAR_NAV_ITEMS } from "@/components/layout/nav-items";

interface DashboardShellProps {
  children: ReactNode;
}

const INTEGRATION_ICONS = {
  n8n: Webhook,
  gemini: Sparkles,
  mongodb: Database,
} as const;

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();

  return (
    <div className="flex h-full flex-col bg-[#0B1222] text-slate-200">
      {/* Brand header */}
      <Link
        href="/"
        onClick={onNavigate}
        className="flex h-16 items-center gap-3 border-b border-slate-800/80 px-5 transition-colors hover:bg-slate-800/40"
      >
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-purple-600 shadow-md shadow-blue-950/50">
          <Cpu className="h-5 w-5 text-white" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold tracking-tight text-white">
            OpsCopilot AI
          </p>
          <p className="truncate text-[11px] font-medium text-slate-400">
            Business Operations Suite
          </p>
        </div>
      </Link>

      {/* Primary navigation */}
      <div className="flex-1 overflow-y-auto px-3 py-5">
        <p className="mb-2.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          Operations
        </p>
        <nav aria-label="Primary Sidebar Navigation" className="space-y-1">
          {SIDEBAR_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              pathname === item.href || pathname.startsWith(`${item.href}/`);

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                className={`group flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-all ${
                  isActive
                    ? "bg-gradient-to-r from-blue-600/90 to-purple-600/85 text-white shadow-sm shadow-blue-950/40"
                    : "text-slate-300 hover:bg-slate-800/70 hover:text-white"
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive
                        ? "text-white"
                        : "text-slate-400 group-hover:text-blue-300"
                    }`}
                    aria-hidden="true"
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {isActive ? (
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-white/80" aria-hidden="true" />
                ) : null}
              </Link>
            );
          })}
        </nav>

        {/* Architecture readiness panel */}
        <div className="mt-8 rounded-xl border border-slate-800/90 bg-[#111A2E] p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Connector Readiness
            </span>
            <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-medium text-slate-300">
              Preview
            </span>
          </div>
          <ul className="mt-3 space-y-2.5">
            {INTEGRATION_READINESS.map((connector) => {
              const ConnectorIcon = INTEGRATION_ICONS[connector.id];
              return (
                <li
                  key={connector.id}
                  className="flex items-center justify-between gap-2 text-xs"
                >
                  <span className="flex items-center gap-2 text-slate-300 truncate">
                    <ConnectorIcon className="h-3.5 w-3.5 shrink-0 text-blue-400" aria-hidden="true" />
                    <span className="truncate">{connector.label.split(" ")[0]}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-400">
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-400/80" aria-hidden="true" />
                    Standby
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 border-t border-slate-800/80 pt-2.5 text-[11px] leading-relaxed text-slate-400">
            UI displays sample operational datasets. Connect n8n, Gemini, and MongoDB when backend workflows are enabled.
          </p>
        </div>
      </div>

      {/* Workspace footer */}
      <div className="border-t border-slate-800/80 px-4 py-3.5">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-500/20 to-purple-500/30 text-xs font-semibold text-blue-300 ring-1 ring-blue-500/30">
            OC
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-white">
              Enterprise Ops Workspace
            </p>
            <p className="truncate text-[11px] text-slate-400">
              Frontend Preview · Sample Mode
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function DashboardShell({ children }: DashboardShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const pathname = usePathname();

  if (pathname === "/") {
    return <>{children}</>;
  }

  const currentNav =
    SIDEBAR_NAV_ITEMS.find(
      (item) => pathname === item.href || pathname.startsWith(`${item.href}/`)
    ) ?? SIDEBAR_NAV_ITEMS[0];

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop fixed navy sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-900/10 lg:block">
        <div className="sticky top-0 h-screen">
          <SidebarContent />
        </div>
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 flex w-72 max-w-[85vw] flex-col shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              aria-label="Close navigation menu"
            >
              <X className="h-5 w-5" />
            </button>
            <SidebarContent onNavigate={() => setMobileMenuOpen(false)} />
          </div>
        </div>
      ) : null}

      {/* Main light content area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="font-medium text-slate-700">OpsCopilot AI</span>
                <span aria-hidden="true">/</span>
                <span className="truncate font-medium text-blue-600">
                  {currentNav.label}
                </span>
              </div>
              <p className="hidden truncate text-xs text-slate-400 sm:block">
                {currentNav.description}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-purple-200/80 bg-purple-50 px-3 py-1 text-xs font-medium text-purple-700">
              <span className="h-1.5 w-1.5 rounded-full bg-purple-500" aria-hidden="true" />
              Sample Data Preview
            </span>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-7xl space-y-6">{children}</div>
        </main>
      </div>
    </div>
  );
}
