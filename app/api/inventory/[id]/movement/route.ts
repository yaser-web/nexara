import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { type, quantity, reason, unitCost, notes } = await req.json()

    if (!['in', 'out', 'adjustment'].includes(type)) {
      return NextResponse.json({ error: 'Invalid movement type' }, { status: 400 })
    }

    const item = await prisma.inventoryItem.findUnique({ where: { id: params.id } })
    if (!item) return NextResponse.json({ error: 'Item not found' }, { status: 404 })

    const newQty = type === 'in'
      ? item.quantity + quantity
      : type === 'out'
      ? item.quantity - quantity
      : quantity

    if (newQty < 0) {
      return NextResponse.json({ error: 'Insufficient stock' }, { status: 400 })
    }

    const [movement, updatedItem] = await prisma.$transaction([
      prisma.inventoryMovement.create({
        data: { itemId: params.id, type, quantity, reason, unitCost, notes }
      }),
      prisma.inventoryItem.update({
        where: { id: params.id },
        data: { quantity: newQty }
      })
    ])

    return NextResponse.json({ movement, item: updatedItem })
  } catch (error) {
    console.error('[POST /api/inventory/[id]/movement]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const body = await req.json()
    const item = await prisma.inventoryItem.update({
      where: { id: params.id },
      data: body
    })
    return NextResponse.json({ item })
  } catch (error) {
    console.error('[PATCH /api/inventory/[id]/movement]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function DELETE(_: NextRequest, { params }: { params: { id: string } }) {
  try {
    await prisma.inventoryItem.delete({ where: { id: params.id } })
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('[DELETE /api/inventory/[id]/movement]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
