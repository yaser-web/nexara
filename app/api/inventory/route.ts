import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'

const ItemSchema = z.object({
  name: z.string().min(1),
  sku: z.string().optional(),
  category: z.string().min(1),
  businessUnit: z.string().optional(),
  costPrice: z.number().positive(),
  sellPrice: z.number().positive(),
  quantity: z.number().int().min(0),
  reorderLevel: z.number().int().min(0),
  unit: z.string().default('pcs'),
  supplier: z.string().optional(),
  notes: z.string().optional(),
})

export async function GET() {
  try {
    const items = await prisma.inventoryItem.findMany({
      orderBy: { name: 'asc' }
    })
    return NextResponse.json({ items })
  } catch (error) {
    console.error('[GET /api/inventory]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const parsed = ItemSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })
    }
    const item = await prisma.inventoryItem.create({ data: parsed.data })
    return NextResponse.json({ item }, { status: 201 })
  } catch (error) {
    console.error('[POST /api/inventory]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
