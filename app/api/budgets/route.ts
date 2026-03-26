import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function GET() {
  try {
    const now = new Date()

    const budgets = await prisma.budget.findMany({
      orderBy: { createdAt: 'desc' }
    })

    if (budgets.length === 0) return NextResponse.json({ budgets: [] })

    // Fetch ALL relevant expenses in one query instead of N aggregate queries
    const minStart = budgets.reduce((min, b) => b.startDate < min ? b.startDate : min, budgets[0].startDate)
    const maxEnd   = budgets.reduce((max, b) => b.endDate   > max ? b.endDate   : max, budgets[0].endDate)

    const expenses = await prisma.transaction.findMany({
      where: { type: 'expense', date: { gte: minStart, lte: maxEnd } },
      select: { category: true, amount: true, date: true }
    })

    const budgetsWithSpending = budgets.map((budget) => {
      const spent = expenses
        .filter(e => e.category === budget.category && e.date >= budget.startDate && e.date <= budget.endDate)
        .reduce((sum, e) => sum + e.amount, 0)

      const remaining = budget.amount - spent
      const percentUsed = Math.round((spent / budget.amount) * 100)
      const isOverBudget = spent > budget.amount
      const daysTotal = Math.round((budget.endDate.getTime() - budget.startDate.getTime()) / 86400000)
      const daysElapsed = Math.round((now.getTime() - budget.startDate.getTime()) / 86400000)
      const daysRemaining = Math.max(0, Math.round((budget.endDate.getTime() - now.getTime()) / 86400000))
      const expectedSpendingRate = daysTotal > 0 ? (daysElapsed / daysTotal) * budget.amount : 0
      const isOnTrack = spent <= expectedSpendingRate * 1.1

      return {
        ...budget,
        spent,
        remaining,
        percentUsed,
        isOverBudget,
        daysRemaining,
        daysElapsed,
        daysTotal,
        isOnTrack,
        projectedTotal: daysElapsed > 0 ? (spent / daysElapsed) * daysTotal : 0,
      }
    })

    return NextResponse.json({ budgets: budgetsWithSpending })
  } catch (error) {
    console.error('[GET /api/budgets]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()

    if (!body.name || !body.category || !body.amount || !body.startDate || !body.endDate) {
      return NextResponse.json({ error: 'Name, category, amount, start and end date required' }, { status: 400 })
    }

    const budget = await prisma.budget.create({
      data: {
        name: body.name,
        category: body.category,
        amount: parseFloat(body.amount),
        period: body.period || 'monthly',
        startDate: new Date(body.startDate),
        endDate: new Date(body.endDate),
        notes: body.notes || null,
      }
    })

    return NextResponse.json({ budget }, { status: 201 })
  } catch (error) {
    console.error('[POST /api/budgets]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const id = searchParams.get('id')
    if (!id) return NextResponse.json({ error: 'ID required' }, { status: 400 })
    await prisma.budget.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('[DELETE /api/budgets]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
