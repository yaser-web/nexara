import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

async function getNextQuoteNumber() {
  const last = await prisma.quotation.findFirst({ orderBy: { number: 'desc' } })
  if (!last) return 'QT-0001'
  const num = parseInt(last.number.split('-')[1] || '0') + 1
  return `QT-${String(num).padStart(4, '0')}`
}

export async function GET() {
  try {
    const quotations = await prisma.quotation.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        items: true,
        customer: { select: { id: true, name: true, phone: true } }
      }
    })
    return NextResponse.json({ quotations })
  } catch (error) {
    console.error('[GET /api/quotations]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { customerId, customerName, items, validUntil, taxRate, discount, notes } = body

    if (!customerName || !items || items.length === 0) {
      return NextResponse.json({ error: 'Customer name and items are required' }, { status: 400 })
    }

    const subtotal = items.reduce((s: number, i: { total: number }) => s + i.total, 0)
    const taxAmount = subtotal * ((taxRate || 0) / 100)
    const total = subtotal + taxAmount - (discount || 0)
    const number = await getNextQuoteNumber()

    const quotation = await prisma.quotation.create({
      data: {
        number,
        customerId: customerId || null,
        customerName,
        status: 'draft',
        validUntil: validUntil ? new Date(validUntil) : null,
        subtotal,
        taxRate: taxRate || 0,
        taxAmount,
        discount: discount || 0,
        total,
        notes: notes || null,
        items: {
          create: items.map((item: {
            description: string
            inventoryItemId?: string
            quantity: number
            unitPrice: number
            total: number
          }) => ({
            description: item.description,
            inventoryItemId: item.inventoryItemId || null,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            total: item.total,
          }))
        }
      },
      include: { items: true }
    })

    return NextResponse.json({ quotation }, { status: 201 })
  } catch (error) {
    console.error('[POST /api/quotations]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
