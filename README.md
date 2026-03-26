# BizAI — Business Intelligence Platform

AI-powered business management for mixed/multiple businesses. Built with Next.js 14, Prisma, PostgreSQL, Claude AI, and Telegram Bot API.

---

## Features

- **Dashboard** — Real-time KPIs: sales, profit, cash flow, debt
- **Transaction Logging** — Sales, expenses, debts, credits with categories and business units
- **Cash Flow Tracking** — Weekly/monthly charts, statements, AI analysis
- **Debt & Credit Management** — Overdue alerts, repayment tracking, health check
- **Inventory Management** — Stock levels, movements (in/out/adjustment), reorder alerts, margin analysis
- **AI Forecasting** — Demand prediction, restock priorities, days-until-stockout
- **AI Financial Reports** — P&L, cash flow, expense audit, sales analysis, business health score
- **Telegram Bot** — Chat with your business AI: query data, get reports, log entries via Telegram

All AI analysis is grounded in your REAL logged data — no fabricated numbers.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 14 App Router, React, Recharts |
| Backend | Next.js API Routes (serverless) |
| Database | PostgreSQL via Prisma ORM |
| AI | Anthropic Claude (claude-opus-4-5) |
| Telegram | Telegram Bot API (webhook) |
| Hosting | Vercel (frontend + API) |
| DB Host | Supabase or Neon (free tier) |

---

## Deployment Guide

### Step 1: Get a Free Database (5 minutes)

**Option A — Supabase (recommended)**
1. Go to https://supabase.com and sign up
2. Click "New Project" — give it a name
3. Go to Settings → Database → Connection String → URI mode
4. Copy the connection string — replace `[YOUR-PASSWORD]` with your project password

**Option B — Neon**
1. Go to https://neon.tech and sign up
2. Create a new project
3. Copy the connection string from the dashboard

### Step 2: Get Anthropic API Key (2 minutes)
1. Go to https://console.anthropic.com
2. Sign up / log in
3. Go to Settings → API Keys → Create Key
4. Copy your key (starts with `sk-ant-`)

### Step 3: Deploy to Vercel (5 minutes)

**Option A — GitHub (recommended)**
1. Push this project to GitHub
2. Go to https://vercel.com and import the repo
3. Add environment variables (see below)
4. Deploy!

**Option B — Vercel CLI**
```bash
npm install -g vercel
cd bizai
vercel
```

### Step 4: Set Environment Variables in Vercel

In your Vercel project → Settings → Environment Variables, add:

| Variable | Value | Where to get |
|----------|-------|-------------|
| `DATABASE_URL` | `postgresql://...` | Supabase / Neon dashboard |
| `ANTHROPIC_API_KEY` | `sk-ant-...` | console.anthropic.com |
| `TELEGRAM_BOT_TOKEN` | `123456:ABC...` | @BotFather on Telegram |

### Step 5: Initialize the Database

After deployment, run these commands once:

```bash
# Install dependencies
npm install

# Push schema to database
npx prisma db push

# (Optional) Seed with sample data
npm run db:seed
```

Or via Vercel CLI after deployment:
```bash
vercel env pull .env.local
npx prisma db push
```

### Step 6: Set Up Telegram Bot (10 minutes)

1. Open Telegram → search **@BotFather**
2. Send `/newbot`
3. Choose a name: e.g. "My Business AI"
4. Choose a username: e.g. `mybizai_bot`
5. Copy the token BotFather gives you
6. In your deployed app, go to **Telegram Bot** page
7. Paste the token and click **Connect**
8. Open your bot in Telegram and send `/start`

---

## Local Development

```bash
# 1. Clone / download the project
cd bizai

# 2. Install dependencies
npm install

# 3. Set up environment variables
cp .env.example .env.local
# Edit .env.local with your values

# 4. Generate Prisma client
npx prisma generate

# 5. Push schema to database
npx prisma db push

# 6. Seed with sample data
npm run db:seed

# 7. Run development server
npm run dev
```

Open http://localhost:3000

---

## Project Structure

```
bizai/
├── app/
│   ├── api/
│   │   ├── transactions/       # CRUD for all financial entries
│   │   │   └── [id]/           # Update/delete by ID
│   │   ├── inventory/          # Inventory management
│   │   │   └── [id]/movement/  # Stock in/out/adjustment
│   │   ├── ai/                 # AI report generation
│   │   └── telegram/           # Telegram webhook handler
│   ├── dashboard/              # Main overview page
│   ├── log/                    # Transaction entry page
│   ├── cashflow/               # Cash flow tracking page
│   ├── debts/                  # Debts & credits page
│   ├── inventory/              # Full inventory management
│   ├── reports/                # AI reports & custom questions
│   ├── telegram/               # Bot setup page
│   ├── globals.css             # Global styles
│   └── layout.tsx              # Root layout + sidebar
├── components/
│   └── Sidebar.tsx             # Navigation sidebar
├── lib/
│   ├── prisma.ts               # Database client singleton
│   ├── anthropic.ts            # Claude AI helpers
│   └── data.ts                 # Business data snapshot builder
├── prisma/
│   ├── schema.prisma           # Database schema
│   └── seed.js                 # Sample data seeder
├── .env.example                # Environment variables template
└── README.md                   # This file
```

---

## Database Schema

- **Transaction** — All financial entries (sales, expenses, debts, credits)
- **InventoryItem** — Products/items with pricing and stock levels
- **InventoryMovement** — Stock movement history (in/out/adjustments)
- **TelegramConfig** — Telegram bot configuration per user
- **AIReport** — Saved AI-generated reports

---

## Telegram Bot Commands

The bot understands natural language. Examples:

| Message | Response |
|---------|----------|
| `/start` | Welcome + instructions |
| "What's my profit this month?" | Real-time P&L from your data |
| "How much do I owe?" | Debt summary with overdue items |
| "Show my cash flow" | Cash position analysis |
| "What's low in stock?" | Inventory alerts |
| "Add sale of 200000 for Client X" | Logs the transaction + confirms |
| "Generate P&L report" | Full profit & loss via Telegram |
| "Am I growing?" | Month-over-month comparison |

---

## Costs

| Service | Cost |
|---------|------|
| Vercel Hosting | Free (Hobby plan) |
| Supabase Database | Free (500MB) |
| Anthropic Claude | ~$0.01–0.05 per report |
| Telegram Bot | Free |

**Total monthly cost: ~$1–5** depending on how many AI reports you generate.

---

## Support & Customization

To add new business units, categories, or report types, edit:
- `app/log/page.tsx` — Add categories and business units
- `app/api/ai/route.ts` — Add new report prompt types
- `prisma/schema.prisma` — Extend the data model

For any issues, check Vercel logs or run `npx prisma studio` to inspect your database visually.
