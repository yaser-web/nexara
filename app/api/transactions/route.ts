import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'

const TransactionSchema = z.object({
  type: z.enum(['sale', 'expense', 'debt', 'credit']),
  description: z.string().min(1),
  amount: z.number().positive(),
  category: z.string().min(1),
  notes: z.string().optional(),
  date: z.string(),
  businessUnit: z.string().optional(),
  isPaid: z.boolean().optional(),
  dueDate: z.string().optional(),
  counterparty: z.string().optional(),
})

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const type = searchParams.get('type')
    const limit = parseInt(searchParams.get('limit') || '100')
    const month = searchParams.get('month')

    const where: Record<string, unknown> = {}
    if (type) where.type = type
    if (month) {
      const [year, m] = month.split('-').map(Number)
      where.date = {
        gte: new Date(year, m - 1, 1),
        lt: new Date(year, m, 1),
      }
    }

    const transactions = await prisma.transaction.findMany({
      where,
      orderBy: { date: 'desc' },
      take: limit,
    })

    return NextResponse.json({ transactions })
  } catch (error) {
    console.error('[GET /api/transactions]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const parsed = TransactionSchema.safeParse(body)

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })
    }

    const tx = await prisma.transaction.create({
      data: {
        ...parsed.data,
        date: new Date(parsed.data.date),
        dueDate: parsed.data.dueDate ? new Date(parsed.data.dueDate) : undefined,
        isPaid: parsed.data.isPaid ?? false,
      }
    })

    return NextResponse.json({ transaction: tx }, { status: 201 })
  } catch (error) {
    console.error('[POST /api/transactions]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
