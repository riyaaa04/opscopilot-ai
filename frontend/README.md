# OpsCopilot AI — Business Operations Copilot

Enterprise SaaS dashboard built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Recharts**, **Lucide React**, **n8n Webhooks**, and **MongoDB**.

## Features

- **Overview Dashboard (`/`)**: Cross-department KPIs, Recharts automation activity and department statistics charts, recent execution logs, and pipeline health indicators (sample dataset preview).
- **Sales Automation (`/sales`)**: Live AI-powered lead qualification integrated with an n8n webhook and MongoDB persistence:
  - KPI summary cards: Total Leads, Hot Leads, Warm Leads, Cold Leads, and Leads Requiring Follow-Up.
  - Interactive leads table with search, priority/follow-up filters, and a `Show Sample Preview Leads` toggle (sample records remain explicitly tagged `Sample`).
  - **Add New Lead** modal with field validation, live loading states, and graceful error handling (never fakes AI qualification or database saves if a service fails).
  - **Lead Details Drawer** showing lead score, transparent 100-point rubric bands, AI reasoning, suggested next action, copyable generated reply, and MongoDB-persisted follow-up status updates.
- **Finance Automation (`/finance`)**: Invoice review table with approval statuses and duplicate invoice detection warnings (sample preview).
- **Customer Support (`/support`)**: Complaint queue with sentiment, priority classification, assigned department, and resolution status (sample preview).
- **Automation History (`/history`)**: Workflow execution logs, duration metrics, status badges, and result summaries (sample preview).

---

## Project Structure

```text
frontend/
├── app/
│   ├── api/sales/leads/
│   │   ├── route.ts               # GET (list MongoDB leads) & POST (save qualified lead)
│   │   └── [id]/route.ts          # PATCH (update follow-up status in MongoDB)
│   ├── finance/page.tsx
│   ├── history/page.tsx
│   ├── sales/page.tsx
│   ├── support/page.tsx
│   ├── layout.tsx
│   └── page.tsx
├── components/
│   ├── charts/                    # Recharts analytics components
│   ├── layout/                    # Dark navy sidebar & responsive dashboard shell
│   ├── sales/                     # AddLeadModal & LeadDetailsDrawer
│   ├── ui/                        # Reusable KpiCard, StatusBadge, SectionCard, DataTableToolbar
│   └── views/                     # Interactive page views
├── lib/
│   ├── db/
│   │   ├── mongodb.ts             # Server-only MongoDB client singleton
│   │   └── sales-leads-repository.ts
│   ├── sales/
│   │   ├── n8n-client.ts          # Client webhook caller & strict response validator
│   │   └── scoring-rubric.ts      # Transparent 100-point business scoring rubric
│   ├── badge-styles.ts
│   ├── formatters.ts
│   ├── mock-data.ts               # Clearly labeled sample datasets
│   └── services/operations-service.ts
├── types/operations.ts
└── .env.example
```

---

## Local Setup

### 1. Install dependencies

```bash
cd frontend
npm install
```

### 2. Configure environment variables

Create `frontend/.env.local` from `frontend/.env.example`:

```bash
cp .env.example .env.local
```

Populate `.env.local` with your own values:

```env
NEXT_PUBLIC_N8N_SALES_WEBHOOK_URL=<your-n8n-sales-webhook-url>
MONGODB_URI=<your-mongodb-connection-string>
MONGODB_DB_NAME=opscopilot_ai
```

> **Security note:** Never prefix `MONGODB_URI` or AI API keys with `NEXT_PUBLIC_`. Database operations run exclusively inside Next.js server-side Route Handlers (`/api/sales/leads`).

### 3. Run the development server

```bash
npm run dev
```

Open http://localhost:3000 (and http://localhost:3000/sales for Sales Automation).

### 4. Verify build & lint

```bash
npx tsc --noEmit
npm run lint
npm run build
```

---

## Configuring the n8n Sales Qualification Webhook

The Sales Automation module sends new lead submissions to `NEXT_PUBLIC_N8N_SALES_WEBHOOK_URL` and expects a structured JSON qualification payload back before persisting to MongoDB.

### Step 1: Create the Webhook Trigger node in n8n
1. Add a **Webhook** trigger node:
   - **HTTP Method:** `POST`
   - **Respond:** `Using 'Respond to Webhook' Node`
   - **Allowed Origins (CORS):** Set to your frontend origin (e.g., `http://localhost:3000` for local development) under Webhook Options so browser `POST` requests succeed.
2. Activate the workflow (or use the Test URL while testing in n8n) and copy the Webhook URL into `NEXT_PUBLIC_N8N_SALES_WEBHOOK_URL` in `.env.local`, then restart `npm run dev`.

### Step 2: Incoming Request Payload
When a user submits the **Add New Lead** form, the app sends:

```json
{
  "customerName": "Jordan Taylor",
  "email": "jordan@acmelogistics.com",
  "company": "Acme Logistics",
  "budget": "$50,000",
  "requirements": "Enterprise AI Sales & Invoice Automation Suite",
  "productInterested": "Enterprise AI Sales & Invoice Automation Suite",
  "enquiryMessage": "Looking to deploy in Q1 across 3 regional sales ops teams.",
  "submittedAt": "2026-12-07T12:00:00.000Z",
  "scoringRubric": {
    "dimensions": [...],
    "priorityBands": {...}
  }
}
```

### Step 3: AI Qualification Node (Gemini / LLM)
Configure your AI node (e.g., Google Gemini Chat Model / Basic LLM Chain / Structured Output Parser) using the transparent 100-point business rubric:
- **Budget Alignment (0–35 pts):** `$75k+` (30–35), `$30k–$74k` (20–29), `$10k–$29k` (10–19), `<$10k` or unclear (0–9)
- **Buying Intent & Urgency (0–30 pts):** Immediate timeline / demo / replacement urgency (22–30), active evaluation (12–21), early research (0–11)
- **Company & Stakeholder Fit (0–20 pts):** Clear B2B fit, decision-maker/champion signals
- **Requirement Clarity (0–15 pts):** Concrete product/integration/volume details
- **Priority Thresholds:** `80–100 = Hot`, `50–79 = Warm`, `0–49 = Cold`

### Step 4: Respond to Webhook Node
Configure the **Respond to Webhook** node to return **JSON** with this exact structure:

```json
{
  "customerName": "Jordan Taylor",
  "email": "jordan@acmelogistics.com",
  "company": "Acme Logistics",
  "budget": "$50,000",
  "requirements": "Enterprise AI Sales & Invoice Automation Suite",
  "leadScore": 84,
  "priority": "Hot",
  "reasoning": "Budget ($50k, 26/35), explicit Q1 deployment timeline (26/30), clear regional ops scope (18/20), and defined product requirements (14/15).",
  "suggestedAction": "Assign senior AE and schedule a technical discovery call within 2 hours.",
  "generatedReply": "Hi Jordan, thanks for reaching out about automating Acme Logistics' regional sales operations for Q1..."
}
```

If the webhook returns a non-2xx HTTP status, times out (30s limit), or omits required fields (`leadScore`, `priority`, `reasoning`, `suggestedAction`, `generatedReply`), OpsCopilot AI displays an explicit error banner and does **not** fabricate qualification data or save an invalid record.

---

## MongoDB API Endpoints

- `GET /api/sales/leads`: Fetches saved live leads from the `sales_leads` MongoDB collection (sorted newest first). Returns `{ leads: [], databaseConfigured: false }` when `MONGODB_URI` is not set.
- `POST /api/sales/leads`: Validates the structured AI qualification payload on the server and inserts a new document into `sales_leads`.
- `PATCH /api/sales/leads/[id]`: Validates `ObjectId` and updates `followUpStatus` and `requiresFollowUp` for a saved lead.
