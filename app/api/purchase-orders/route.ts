import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

async function getNextPONumber() {
  const last = await prisma.purchaseOrder.findFirst({ orderBy: { number: 'desc' } })
  if (!last) return 'PO-0001'
  const num = parseInt(last.number.split('-')[1] || '0') + 1
  return `PO-${String(num).padStart(4, '0')}`
}

export async function GET() {
  try {
    const orders = await prisma.purchaseOrder.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        items: true,
        supplier: { select: { id: true, name: true, phone: true } }
      }
    })
    return NextResponse.json({ orders })
  } catch (error) {
    console.error('[GET /api/purchase-orders]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { supplierId, supplierName, items, expectedDate, notes } = body

    if (!supplierName || !items || items.length === 0) {
      return NextResponse.json({ error: 'Supplier name and items are required' }, { status: 400 })
    }

    const subtotal = items.reduce((s: number, i: { total: number }) => s + i.total, 0)
    const number = await getNextPONumber()

    const order = await prisma.purchaseOrder.create({
      data: {
        number,
        supplierId: supplierId || null,
        supplierName,
        status: 'draft',
        expectedDate: expectedDate ? new Date(expectedDate) : null,
        subtotal,
        total: subtotal,
        amountPaid: 0,
        notes: notes || null,
        items: {
          create: items.map((item: {
            description: string
            inventoryItemId?: string
            quantity: number
            unitCost: number
            total: number
          }) => ({
            description: item.description,
            inventoryItemId: item.inventoryItemId || null,
            quantity: item.quantity,
            unitCost: item.unitCost,
            receivedQty: 0,
            total: item.total,
          }))
        }
      },
      include: { items: true }
    })

    return NextResponse.json({ order }, { status: 201 })
  } catch (error) {
    console.error('[POST /api/purchase-orders]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
