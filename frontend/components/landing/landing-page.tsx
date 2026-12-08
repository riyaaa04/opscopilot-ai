import Link from "next/link";
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Cpu,
  Database,
  FileSpreadsheet,
  History,
  LayoutDashboard,
  LifeBuoy,
  MailCheck,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Webhook,
  Workflow,
} from "lucide-react";

const NAV_LINKS = [
  { label: "About", href: "#about" },
  { label: "Modules", href: "#modules" },
  { label: "How It Works", href: "#how-it-works" },
  { label: "Use Cases", href: "#use-cases" },
  { label: "Tech Stack", href: "#tech-stack" },
];

const CORE_MODULES = [
  {
    title: "Sales Automation",
    badge: "Live n8n + MongoDB + Gmail",
    href: "/sales",
    icon: TrendingUp,
    accent: "from-blue-600 to-purple-600",
    description:
      "Qualifies inbound leads with a transparent 100-point scoring rubric, sends tracked Gmail follow-ups, detects replies, and generates editable Gemini response drafts pending human approval.",
    highlights: [
      "100-point rubric (Hot / Warm / Cold)",
      "Gmail thread & reply detection",
      "Manual approval before sending",
    ],
  },
  {
    title: "Operations Overview",
    badge: "Executive Command Center",
    href: "/overview",
    icon: LayoutDashboard,
    accent: "from-indigo-600 to-blue-600",
    description:
      "Unified cross-department metrics covering leads processed, invoices reviewed, support tickets resolved, estimated hours saved, and live pipeline health indicators.",
    highlights: [
      "Daily automation activity charts",
      "Department throughput breakdown",
      "Pipeline status monitors",
    ],
  },
  {
    title: "Finance Automation",
    badge: "AP Intake & Audit",
    href: "/finance",
    icon: FileSpreadsheet,
    accent: "from-emerald-600 to-teal-600",
    description:
      "Streamlines accounts payable review with structured invoice tables, approval tracking, and duplicate invoice detection warnings before payout.",
    highlights: [
      "Approval & flagging workflows",
      "Duplicate invoice checks",
      "Vendor & amount visibility",
    ],
  },
  {
    title: "Customer Support Triage",
    badge: "Sentiment & Routing",
    href: "/support",
    icon: LifeBuoy,
    accent: "from-purple-600 to-pink-600",
    description:
      "Classifies incoming customer tickets by sentiment and P1–P4 urgency while routing issues to the right operational team with clear resolution states.",
    highlights: [
      "Sentiment & priority detection",
      "Automated department routing",
      "Escalation & SLA tracking",
    ],
  },
  {
    title: "Automation History",
    badge: "Execution Logs",
    href: "/history",
    icon: History,
    accent: "from-slate-700 to-slate-900",
    description:
      "Full visibility into workflow execution runs, duration metrics, success/warning statuses, and concise outcome summaries across every department.",
    highlights: [
      "Cross-workflow run logs",
      "Execution latency tracking",
      "Audit-ready result summaries",
    ],
  },
];

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Intake & Webhook Trigger",
    description:
      "Inbound leads from the dashboard or incoming customer email replies trigger dedicated n8n automation webhooks.",
    icon: Webhook,
  },
  {
    step: "02",
    title: "Gemini AI Reasoning",
    description:
      "Google Gemini evaluates leads against a 100-point rubric or analyzes customer replies for intent, sentiment, buying intent, and recommended action.",
    icon: Sparkles,
  },
  {
    step: "03",
    title: "MongoDB Persistence & Threading",
    description:
      "Structured scores, Gmail message and thread IDs, reply snippets, and AI drafts are stored reliably in MongoDB.",
    icon: Database,
  },
  {
    step: "04",
    title: "Human Review & Approval",
    description:
      "Operators inspect the AI reasoning, edit the response subject or body inside the drawer, and explicitly confirm before any Gmail email is dispatched.",
    icon: ShieldCheck,
  },
];

const USE_CASES = [
  {
    title: "High-Velocity Inbound Sales Qualification",
    audience: "Sales & Revenue Operations",
    problem:
      "Sales teams waste hours manually reading enquiry forms, calculating budget fit, and writing repetitive initial outreach emails.",
    solution:
      "OpsCopilot AI scores every lead across 5 weighted dimensions, classifies priority (Hot, Warm, Cold), and prepares a ready-to-review Gmail follow-up draft in seconds.",
  },
  {
    title: "Reply Intent Detection Without Auto-Send Risk",
    audience: "Account Executives & Founders",
    problem:
      "Automated email responders often hallucinate commitments or reply inappropriately to nuanced customer questions.",
    solution:
      "When a prospect replies on Gmail, n8n + Gemini analyze intent and draft a tailored response, while OpsCopilot enforces explicit manual confirmation before sending.",
  },
  {
    title: "Accounts Payable Visibility & Duplicate Prevention",
    audience: "Finance & Operations Teams",
    problem:
      "Manual invoice tracking across spreadsheets increases the risk of missed approvals and duplicate vendor payments.",
    solution:
      "Centralizes AP invoice statuses (Approved, Auto-Matched, Pending Review, Flagged) and highlights duplicate checks in one operational view.",
  },
  {
    title: "AI-Assisted Support Triage & Escalation",
    audience: "Customer Support Leaders",
    problem:
      "Urgent or frustrated customer complaints get buried in chronological queues alongside routine questions.",
    solution:
      "Surfaces ticket sentiment, P1–P4 severity, and target department routing so critical escalations are handled immediately.",
  },
];

const TECH_STACK = [
  { name: "Next.js App Router", detail: "Full-stack React UI & Route Handlers" },
  { name: "TypeScript", detail: "End-to-end typed models & APIs" },
  { name: "Tailwind CSS", detail: "Responsive SaaS design system" },
  { name: "n8n Workflows", detail: "Webhook orchestration & Gmail nodes" },
  { name: "Google Gemini", detail: "Structured lead & reply intelligence" },
  { name: "MongoDB", detail: "Persistent lead & audit storage" },
  { name: "Gmail Threading", detail: "Message & thread ID reply tracking" },
  { name: "Recharts", detail: "Interactive operational analytics" },
];

export function LandingPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Website Header */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 to-purple-600 shadow-sm shadow-blue-950/20">
              <Cpu className="h-5 w-5 text-white" aria-hidden="true" />
            </div>
            <div>
              <span className="block text-sm font-bold tracking-tight text-slate-950">
                OpsCopilot AI
              </span>
              <span className="block text-[11px] font-medium text-slate-500">
                Business Operations Copilot
              </span>
            </div>
          </Link>

          <nav
            aria-label="Website Navigation"
            className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex"
          >
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="transition-colors hover:text-blue-600"
              >
                {link.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/sales"
              className="hidden rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-blue-300 hover:text-blue-700 sm:inline-flex"
            >
              Sales Module
            </Link>
            <Link
              href="/overview"
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-purple-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition-opacity hover:opacity-95"
            >
              See Demo
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero Section */}
        <section className="relative overflow-hidden border-b border-slate-200/80 bg-[#0B1222] text-white">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(124,58,237,0.24),transparent_45%),radial-gradient(circle_at_bottom_left,rgba(37,99,235,0.22),transparent_45%)]"
          />

          <div className="relative mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-12 lg:px-8 lg:py-24">
            <div className="space-y-6 lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-blue-400/30 bg-blue-500/10 px-3.5 py-1.5 text-xs font-medium text-blue-200">
                <Sparkles className="h-3.5 w-3.5 text-purple-300" aria-hidden="true" />
                AI Business Operations Suite · Human-in-the-Loop
              </div>

              <h1 className="text-3xl font-bold tracking-tight text-white sm:text-5xl sm:leading-[1.12]">
                Run Sales, Finance, and Support Ops with{" "}
                <span className="bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
                  Transparent AI Automation
                </span>
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
                OpsCopilot AI unifies n8n workflow orchestration, Google Gemini
                reasoning, Gmail conversation tracking, and MongoDB persistence in one
                operational command center—automating triage and drafting while keeping
                your team in final control.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  href="/overview"
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-950/50 transition-opacity hover:opacity-95"
                >
                  See Demo
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <a
                  href="#about"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/70 px-5 py-3 text-sm font-semibold text-slate-200 transition-colors hover:border-slate-500 hover:text-white"
                >
                  Learn How It Works
                </a>
              </div>

              <div className="grid grid-cols-3 gap-4 border-t border-slate-800 pt-6 text-xs">
                <div>
                  <p className="text-lg font-bold text-white">5 Modules</p>
                  <p className="text-slate-400">Overview, Sales, Finance, Support, History</p>
                </div>
                <div>
                  <p className="text-lg font-bold text-white">100-Pt Rubric</p>
                  <p className="text-slate-400">Explainable AI lead scoring</p>
                </div>
                <div>
                  <p className="text-lg font-bold text-white">100% Reviewed</p>
                  <p className="text-slate-400">Explicit approval before email send</p>
                </div>
              </div>
            </div>

            {/* Architectural Preview Card */}
            <div className="lg:col-span-6">
              <div className="rounded-2xl border border-slate-800 bg-[#111A2E]/95 p-5 shadow-2xl shadow-black/40 sm:p-6">
                <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-purple-600">
                      <Bot className="h-4 w-4 text-white" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-xs font-semibold text-white">
                        Live Operational Loop
                      </p>
                      <p className="text-[11px] text-slate-400">
                        n8n · Gemini · Gmail · MongoDB
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    Human-Approved
                  </span>
                </div>

                <div className="mt-4 space-y-3">
                  <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-blue-300">
                        1. AI Lead Qualification
                      </span>
                      <span className="rounded-full bg-rose-500/15 px-2 py-0.5 text-[11px] font-semibold text-rose-300">
                        Hot · 90 / 100
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                      Scores budget fit, problem clarity, product relevance, urgency, and
                      company context with structured Gemini reasoning.
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-purple-300">
                        2. Tracked Gmail Follow-Up &amp; Reply Detection
                      </span>
                      <span className="rounded-full bg-purple-500/15 px-2 py-0.5 text-[11px] font-semibold text-purple-200">
                        Thread Linked
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                      Persists Gmail message and thread IDs on send so incoming
                      customer replies automatically match the right lead record.
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-emerald-300">
                        3. AI Reply Analysis &amp; Manual Approval
                      </span>
                      <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-200">
                        Pending Approval
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                      Extracts Intent, Sentiment, Buying Intent, Recommended Action, and
                      an editable response draft—sent only after explicit user confirmation.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* About Section */}
        <section id="about" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center">
            <div className="space-y-4 lg:col-span-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
                About OpsCopilot AI
              </p>
              <h2 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
                Why we built an explainable AI Operations Copilot
              </h2>
              <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
                Modern operations teams juggle inbound leads across forms and Gmail,
                invoice approvals across finance sheets, and urgent customer tickets
                across support tools. Purely manual workflows slow down response times,
                while unguarded autonomous bots risk sending inaccurate emails.
              </p>
              <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
                OpsCopilot AI bridges that gap by pairing automated n8n + Gemini
                intelligence with clear rubrics, MongoDB audit trails, and explicit
                human sign-off inside a single clean dashboard.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
              <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                <CheckCircle2 className="h-5 w-5 text-blue-600" aria-hidden="true" />
                <h3 className="mt-3 text-sm font-semibold text-slate-950">
                  No Black-Box Scoring
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  Every lead score breaks down across 5 transparent criteria totaling 100
                  points, showing exact point rationale and SLA bands.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                <MailCheck className="h-5 w-5 text-purple-600" aria-hidden="true" />
                <h3 className="mt-3 text-sm font-semibold text-slate-950">
                  Closed-Loop Email Tracking
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  Stores Gmail message IDs, thread IDs, sent timestamps, and incoming
                  reply snippets directly alongside each lead document.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                <ShieldCheck className="h-5 w-5 text-emerald-600" aria-hidden="true" />
                <h3 className="mt-3 text-sm font-semibold text-slate-950">
                  Strict Manual Approval
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  Follow-up emails and AI-analyzed reply responses are editable in the
                  drawer and require explicit operator confirmation before dispatch.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                <Workflow className="h-5 w-5 text-indigo-600" aria-hidden="true" />
                <h3 className="mt-3 text-sm font-semibold text-slate-950">
                  Unified Operations View
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  Connects Sales, Finance, Support, and Workflow Execution History in one
                  consistent interface built for fast daily review.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Core Modules Section */}
        <section
          id="modules"
          className="border-y border-slate-200/80 bg-white py-16 lg:py-20"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-purple-600">
                Platform Modules
              </p>
              <h2 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
                Everything inside the OpsCopilot AI workspace
              </h2>
              <p className="text-sm text-slate-600 sm:text-base">
                Explore each operational department module built into the platform.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {CORE_MODULES.map((mod) => {
                const Icon = mod.icon;
                return (
                  <div
                    key={mod.title}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-slate-50/50 p-6 transition-shadow hover:shadow-md"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-3">
                        <span
                          className={`inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${mod.accent} text-white shadow-xs`}
                        >
                          <Icon className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600">
                          {mod.badge}
                        </span>
                      </div>

                      <h3 className="mt-4 text-base font-semibold text-slate-950">
                        {mod.title}
                      </h3>
                      <p className="mt-2 text-xs leading-relaxed text-slate-600">
                        {mod.description}
                      </p>

                      <ul className="mt-4 space-y-1.5 border-t border-slate-200/80 pt-3.5 text-xs text-slate-700">
                        {mod.highlights.map((item) => (
                          <li key={item} className="flex items-center gap-2">
                            <CheckCircle2
                              className="h-3.5 w-3.5 shrink-0 text-blue-600"
                              aria-hidden="true"
                            />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="mt-5 pt-2">
                      <Link
                        href={mod.href}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700"
                      >
                        Open {mod.title}
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section
          id="how-it-works"
          className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20"
        >
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
              End-to-End Flow
            </p>
            <h2 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
              How OpsCopilot AI automates work safely
            </h2>
            <p className="text-sm text-slate-600 sm:text-base">
              A four-stage architecture connecting real-time webhooks, AI evaluation,
              persistent storage, and human approval.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {WORKFLOW_STEPS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-purple-600">
                      STEP {item.step}
                    </span>
                    <Icon className="h-4 w-4 text-blue-600" aria-hidden="true" />
                  </div>
                  <h3 className="mt-3 text-sm font-semibold text-slate-950">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Use Cases */}
        <section
          id="use-cases"
          className="border-y border-slate-200/80 bg-white py-16 lg:py-20"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-purple-600">
                Practical Uses
              </p>
              <h2 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
                Real business problems OpsCopilot AI solves
              </h2>
              <p className="text-sm text-slate-600 sm:text-base">
                Designed for lean teams that need faster turnaround without sacrificing
                oversight or auditability.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
              {USE_CASES.map((uc) => (
                <div
                  key={uc.title}
                  className="rounded-2xl border border-slate-200/90 bg-slate-50/60 p-6"
                >
                  <span className="inline-block rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700 ring-1 ring-blue-200/70">
                    {uc.audience}
                  </span>
                  <h3 className="mt-3 text-base font-semibold text-slate-950">
                    {uc.title}
                  </h3>
                  <div className="mt-3 space-y-2 text-xs leading-relaxed">
                    <p className="text-slate-600">
                      <strong className="font-semibold text-slate-800">Challenge: </strong>
                      {uc.problem}
                    </p>
                    <p className="text-slate-700">
                      <strong className="font-semibold text-purple-700">
                        With OpsCopilot AI:{" "}
                      </strong>
                      {uc.solution}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Tech Stack */}
        <section
          id="tech-stack"
          className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
                Architecture &amp; Stack
              </p>
              <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
                Built with production web and automation primitives
              </h2>
            </div>
            <p className="text-xs text-slate-500 sm:text-sm">
              Server-side secret isolation · Strict payload validation
            </p>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {TECH_STACK.map((tech) => (
              <div
                key={tech.name}
                className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
              >
                <p className="text-sm font-semibold text-slate-950">{tech.name}</p>
                <p className="mt-1 text-xs text-slate-500">{tech.detail}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Bottom CTA: See Demo */}
        <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8 lg:pb-24">
          <div className="relative overflow-hidden rounded-3xl bg-[#0B1222] px-6 py-12 text-white shadow-xl sm:px-12 sm:py-16">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_right,rgba(124,58,237,0.32),transparent_50%),radial-gradient(circle_at_left,rgba(37,99,235,0.28),transparent_50%)]"
            />
            <div className="relative flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
              <div className="max-w-2xl space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-blue-300">
                  Interactive Dashboard Walkthrough
                </p>
                <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
                  Ready to explore OpsCopilot AI?
                </h2>
                <p className="text-sm leading-relaxed text-slate-300 sm:text-base">
                  Launch the main OpsCopilot AI workspace to inspect cross-department
                  KPIs, live AI lead qualification, Gmail follow-up approvals, reply
                  analysis drafts, finance reviews, and support queues.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <Link
                  href="/overview"
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-purple-600 px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-blue-950/50 transition-opacity hover:opacity-95"
                >
                  See Demo
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/sales"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-5 py-3.5 text-sm font-semibold text-slate-200 transition-colors hover:border-slate-500 hover:text-white"
                >
                  Open Live Sales Pipeline
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 py-8 text-xs text-slate-500 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-gradient-to-br from-blue-600 to-purple-600 text-white">
              <Cpu className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="font-semibold text-slate-800">OpsCopilot AI</span>
            <span>· Enterprise Business Operations Suite</span>
          </div>

          <div className="flex flex-wrap items-center gap-4 font-medium text-slate-600">
            <Link href="/overview" className="hover:text-blue-600">
              Overview
            </Link>
            <Link href="/sales" className="hover:text-blue-600">
              Sales
            </Link>
            <Link href="/finance" className="hover:text-blue-600">
              Finance
            </Link>
            <Link href="/support" className="hover:text-blue-600">
              Support
            </Link>
            <Link href="/history" className="hover:text-blue-600">
              History
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
