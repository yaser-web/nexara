import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function GET() {
  try {
    const customers = await prisma.customer.findMany({
      orderBy: { name: 'asc' },
      include: {
        invoices: {
          select: {
            id: true, total: true, amountPaid: true,
            status: true, issueDate: true, dueDate: true
          }
        }
      }
    })

    const customersWithScore = customers.map(c => {
      const total = (c.onTimePayments || 0) + (c.latePayments || 0) + (c.defaultedPayments || 0)
      const onTimeRate = total > 0 ? (c.onTimePayments || 0) / total : 0.5
      const defaultPenalty = (c.defaultedPayments || 0) > 0 ? -10 : 10
      const score = Math.max(0, Math.min(100, Math.round(
        onTimeRate * 40 +
        Math.min(20, Math.floor((c.totalOrders || 0) / 2)) +
        Math.min(15, Math.floor((c.totalRevenue || 0) / 500000)) +
        defaultPenalty
      )))
      const riskLevel = score >= 75 ? 'low' : score >= 55 ? 'medium' : score >= 35 ? 'high' : 'very_high'
      const recommendation =
        score >= 75 ? 'Excellent customer. Safe to extend generous credit terms.' :
        score >= 55 ? 'Reliable customer. Standard credit terms apply.' :
        score >= 35 ? 'Some issues. Reduce credit limit and require deposits.' :
        'High risk. Cash on delivery only.'
      return {
        ...c,
        credibility: { score, riskLevel, recommendation, maxCreditRecommended: score >= 55 ? (c.totalRevenue || 0) * 0.15 : 0, breakdown: {} }
      }
    })

    return NextResponse.json({ customers: customersWithScore })
  } catch (error) {
    console.error('[GET /api/customers]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    if (!body.name) {
      return NextResponse.json({ error: 'Name is required' }, { status: 400 })
    }
    const customer = await prisma.customer.create({
      data: {
        name: body.name,
        phone: body.phone || null,
        email: body.email || null,
        address: body.address || null,
        type: body.type || 'retail',
        creditLimit: parseFloat(body.creditLimit) || 0,
        notes: body.notes || null,
      }
    })
    return NextResponse.json({ customer }, { status: 201 })
  } catch (error) {
    console.error('[POST /api/customers]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
