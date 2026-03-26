import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function GET() {
  try {
    const categories = await prisma.inventoryCategory.findMany({ orderBy: { name: 'asc' } })
    return NextResponse.json({ categories })
  } catch (error) {
    console.error('[GET /api/inventory/categories]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const { name, color } = await req.json()
    if (!name) return NextResponse.json({ error: 'Name required' }, { status: 400 })

    // Auto-generate abbreviation from name: first 4 letters uppercase
    const words = name.trim().split(/\s+/)
    let abbr = ''
    if (words.length >= 2) {
      abbr = words.map((w: string) => w[0]).join('').toUpperCase().slice(0, 4)
    } else {
      abbr = name.replace(/\s/g, '').toUpperCase().slice(0, 4)
    }

    // Check if abbreviation exists, append number if needed
    const existing = await prisma.inventoryCategory.findMany({ where: { abbreviation: { startsWith: abbr } } })
    const finalAbbr = existing.length > 0 ? `${abbr}${existing.length}` : abbr

    const category = await prisma.inventoryCategory.create({
      data: { name: name.trim(), abbreviation: finalAbbr, color: color || '#6C63FF' }
    })
    return NextResponse.json({ category }, { status: 201 })
  } catch (error) {
    console.error('[POST /api/inventory/categories]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const id = searchParams.get('id')
    if (!id) return NextResponse.json({ error: 'ID required' }, { status: 400 })
    await prisma.inventoryCategory.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('[DELETE /api/inventory/categories]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
