import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function GET() {
  try {
    const rates = await prisma.currencyRate.findMany({ orderBy: { code: 'asc' } })
    return NextResponse.json({ rates })
  } catch (error) {
    console.error('[GET /api/settings/currencies]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const { code, rateToTZS } = await req.json()
    if (!code || rateToTZS == null) {
      return NextResponse.json({ error: 'code and rateToTZS required' }, { status: 400 })
    }
    const rate = await prisma.currencyRate.update({
      where: { code },
      data: { rateToTZS, updatedAt: new Date() }
    })
    return NextResponse.json({ rate })
  } catch (error) {
    console.error('[PATCH /api/settings/currencies]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
