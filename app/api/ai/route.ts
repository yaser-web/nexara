import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { analyzeBusinessData } from '@/lib/anthropic'
import { getBusinessSnapshot } from '@/lib/data'

const REPORT_PROMPTS: Record<string, string> = {
  pl: 'Generate a detailed Profit & Loss report with revenue breakdown, expense breakdown, gross profit, net profit, and margin analysis. Compare this month to last month.',
  cashflow: 'Analyze cash flow in detail. Show inflows vs outflows, identify the biggest cash drains, forecast if cash flow is sustainable, and give specific advice to improve liquidity.',
  debt: 'Conduct a full debt health check. Calculate debt-to-income ratio, highlight overdue debts, prioritize what to pay first, and give a concrete debt reduction plan.',
  sales: 'Analyze sales performance deeply. Show which categories and business units perform best, identify trends, highlight the best and worst performers, and give growth strategies.',
  expense: 'Audit all expenses thoroughly. Identify the top cost centers, flag any unusual or high expenses, compare to sales revenue, and recommend specific cuts or optimizations.',
  health: 'Give an overall business health score out of 100 with detailed reasoning. Assess profitability, liquidity, debt levels, inventory health, and growth. Provide the top 5 most impactful actions to take immediately.',
  inventory: 'Analyze inventory in depth. Identify slow-moving items, calculate turnover rates, flag low stock risks, find overstocked items tying up cash, and recommend restocking priorities with forecasted demand.',
  forecast: 'Based on current trends, forecast next month\'s revenue, expenses, and profit. Identify risks to the forecast and what conditions would change it.',
}

export async function POST(req: NextRequest) {
  try {
    const { type, customPrompt } = await req.json()

    const prompt = customPrompt || REPORT_PROMPTS[type]
    if (!prompt) {
      return NextResponse.json({ error: 'Invalid report type' }, { status: 400 })
    }

    const data = await getBusinessSnapshot()
    const analysis = await analyzeBusinessData(prompt, data as Record<string, unknown>)

    await prisma.aIReport.create({
      data: {
        type: type || 'custom',
        content: analysis,
        period: data.period.current,
      }
    })

    return NextResponse.json({ analysis, data })
  } catch (error) {
    console.error('[POST /api/ai]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function GET() {
  try {
    const reports = await prisma.aIReport.findMany({
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: { id: true, type: true, period: true, createdAt: true, content: true }
    })
    return NextResponse.json({ reports })
  } catch (error) {
    console.error('[GET /api/ai]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
