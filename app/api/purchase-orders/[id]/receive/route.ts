import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { items } = await req.json()

    const updated = await prisma.$transaction(async (tx) => {
      for (const item of items) {
        if (item.inventoryItemId && item.quantity > 0) {
          const inv = await tx.inventoryItem.findUnique({ where: { id: item.inventoryItemId } })
          if (inv) {
            await tx.inventoryItem.update({
              where: { id: item.inventoryItemId },
              data: { quantity: inv.quantity + item.quantity }
            })
            await tx.inventoryMovement.create({
              data: {
                itemId: item.inventoryItemId,
                type: 'in',
                quantity: item.quantity,
                reason: 'purchase',
                unitCost: item.unitCost,
                notes: `PO-${params.id}`,
              }
            })
          }
        }
      }

      const order = await tx.purchaseOrder.findUnique({ where: { id: params.id } })
      if (order) {
        await tx.transaction.create({
          data: {
            type: 'expense',
            description: `Stock received — ${order.number} from ${order.supplierName}`,
            amount: order.total,
            category: 'Inventory Purchase',
            date: new Date(),
            counterparty: order.supplierName,
          }
        })
      }

      return tx.purchaseOrder.update({
        where: { id: params.id },
        data: { status: 'received' },
        include: { items: true }
      })
    })

    return NextResponse.json({ order: updated })
  } catch (error) {
    console.error('[POST /api/purchase-orders/[id]/receive]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
