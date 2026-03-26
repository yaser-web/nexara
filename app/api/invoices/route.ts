import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

async function getNextInvoiceNumber() {
  const last = await prisma.invoice.findFirst({ orderBy: { number: 'desc' } })
  if (!last) return 'INV-0001'
  const num = parseInt(last.number.split('-')[1] || '0') + 1
  return `INV-${String(num).padStart(4, '0')}`
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const status = searchParams.get('status')
    const customerId = searchParams.get('customerId')

    const where: Record<string, unknown> = {}
    if (status) where.status = status
    if (customerId) where.customerId = customerId

    const invoices = await prisma.invoice.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        items: true,
        payments: true,
        customer: { select: { id: true, name: true, phone: true } }
      }
    })
    return NextResponse.json({ invoices })
  } catch (error) {
    console.error('[GET /api/invoices]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { customerId, customerName, items, dueDate, taxRate, discount, notes } = body

    if (!customerName || !items || items.length === 0) {
      return NextResponse.json({ error: 'Customer name and items are required' }, { status: 400 })
    }

    const subtotal = items.reduce((s: number, i: { total: number }) => s + i.total, 0)
    const taxAmount = subtotal * ((taxRate || 0) / 100)
    const total = subtotal + taxAmount - (discount || 0)
    const number = await getNextInvoiceNumber()

    const invoice = await prisma.$transaction(async (tx) => {
      const created = await tx.invoice.create({
        data: {
          number,
          customerId: customerId || null,
          customerName,
          status: 'draft',
          dueDate: dueDate ? new Date(dueDate) : null,
          subtotal,
          taxRate: taxRate || 0,
          taxAmount,
          discount: discount || 0,
          total,
          amountPaid: 0,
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
        include: { items: true, payments: true }
      })

      // Auto-reduce inventory stock for each item (atomic with invoice creation)
      for (const item of items) {
        if (item.inventoryItemId) {
          const inv = await tx.inventoryItem.findUnique({ where: { id: item.inventoryItemId } })
          if (inv) {
            const newQty = Math.max(0, inv.quantity - item.quantity)
            await tx.inventoryItem.update({
              where: { id: item.inventoryItemId },
              data: { quantity: newQty }
            })
            await tx.inventoryMovement.create({
              data: {
                itemId: item.inventoryItemId,
                type: 'out',
                quantity: item.quantity,
                reason: 'sale',
                notes: `Invoice ${number}`,
              }
            })
          }
        }
      }

      return created
    })

    return NextResponse.json({ invoice }, { status: 201 })
  } catch (error) {
    console.error('[POST /api/invoices]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
