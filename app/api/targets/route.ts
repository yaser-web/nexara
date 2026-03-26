import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function GET() {
  try {
    const now = new Date()
    const targets = await prisma.salesTarget.findMany({ orderBy: { createdAt: 'desc' } })

    const targetsWithProgress = await Promise.all(targets.map(async target => {
      const sales = await prisma.transaction.aggregate({
        where: {
          type: 'sale',
          date: { gte: target.startDate, lte: target.endDate },
          ...(target.businessUnit ? { businessUnit: target.businessUnit } : {})
        },
        _sum: { amount: true }
      })

      const achieved = sales._sum.amount || 0
      const percentage = Math.round((achieved / target.targetAmount) * 100)
      const daysTotal = Math.round((target.endDate.getTime() - target.startDate.getTime()) / 86400000)
      const daysElapsed = Math.max(0, Math.round((now.getTime() - target.startDate.getTime()) / 86400000))
      const daysRemaining = Math.max(0, Math.round((target.endDate.getTime() - now.getTime()) / 86400000))
      const expectedRate = daysTotal > 0 ? (daysElapsed / daysTotal) * target.targetAmount : 0
      const isOnTrack = achieved >= expectedRate * 0.85

      return {
        ...target,
        achieved,
        percentage,
        remaining: target.targetAmount - achieved,
        daysRemaining,
        daysElapsed,
        daysTotal,
        isOnTrack,
        projectedTotal: daysElapsed > 0 ? (achieved / daysElapsed) * daysTotal : 0,
      }
    }))

    return NextResponse.json({ targets: targetsWithProgress })
  } catch (error) {
    console.error('[GET /api/targets]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    if (!body.name || !body.targetAmount || !body.startDate || !body.endDate) {
      return NextResponse.json({ error: 'Name, amount, start and end date required' }, { status: 400 })
    }

    const target = await prisma.salesTarget.create({
      data: {
        name: body.name,
        businessUnit: body.businessUnit || null,
        targetAmount: parseFloat(body.targetAmount),
        period: body.period || 'monthly',
        startDate: new Date(body.startDate),
        endDate: new Date(body.endDate),
      }
    })

    return NextResponse.json({ target }, { status: 201 })
  } catch (error) {
    console.error('[POST /api/targets]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const id = searchParams.get('id')
    if (!id) return NextResponse.json({ error: 'ID required' }, { status: 400 })
    await prisma.salesTarget.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('[DELETE /api/targets]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
