import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function GET() {
  try {
    const prices = await prisma.supplierPrice.findMany({
      orderBy: { lastUpdated: 'desc' },
      include: { supplier: { select: { id: true, name: true } } }
    })
    return NextResponse.json({ prices })
  } catch (error) {
    console.error('[GET /api/supplier-prices]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    if (!body.supplierId || !body.itemName || !body.unitCost) {
      return NextResponse.json({ error: 'Supplier, item name and cost required' }, { status: 400 })
    }

    const price = await prisma.supplierPrice.create({
      data: {
        supplierId: body.supplierId,
        inventoryItemId: body.inventoryItemId || null,
        itemName: body.itemName,
        unitCost: parseFloat(body.unitCost),
        minOrderQty: parseInt(body.minOrderQty) || 1,
        currency: body.currency || 'TZS',
        notes: body.notes || null,
      }
    })

    return NextResponse.json({ price }, { status: 201 })
  } catch (error) {
    console.error('[POST /api/supplier-prices]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
