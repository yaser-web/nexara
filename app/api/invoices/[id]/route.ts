import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function GET(_: NextRequest, { params }: { params: { id: string } }) {
  try {
    const invoice = await prisma.invoice.findUnique({
      where: { id: params.id },
      include: {
        items: true,
        payments: { orderBy: { date: 'desc' } },
        customer: true,
      }
    })
    if (!invoice) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    return NextResponse.json({ invoice })
  } catch (error) {
    console.error('[GET /api/invoices/[id]]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const body = await req.json()
    const invoice = await prisma.invoice.update({
      where: { id: params.id },
      data: {
        status: body.status,
        notes: body.notes,
        dueDate: body.dueDate ? new Date(body.dueDate) : undefined,
      }
    })
    return NextResponse.json({ invoice })
  } catch (error) {
    console.error('[PATCH /api/invoices/[id]]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
