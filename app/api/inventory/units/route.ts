import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function GET() {
  try {
    const units = await prisma.inventoryUnit.findMany({ orderBy: { name: 'asc' } })
    return NextResponse.json({ units })
  } catch (error) {
    console.error('[GET /api/inventory/units]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const { name } = await req.json()
    if (!name) return NextResponse.json({ error: 'Name required' }, { status: 400 })
    const unit = await prisma.inventoryUnit.create({ data: { name: name.trim().toLowerCase() } })
    return NextResponse.json({ unit }, { status: 201 })
  } catch (error) {
    console.error('[POST /api/inventory/units]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const id = searchParams.get('id')
    if (!id) return NextResponse.json({ error: 'ID required' }, { status: 400 })
    await prisma.inventoryUnit.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('[DELETE /api/inventory/units]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
