import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function GET() {
  try {
    const suppliers = await prisma.supplier.findMany({
      orderBy: { name: 'asc' },
      include: {
        purchaseOrders: {
          select: { id: true, total: true, amountPaid: true, status: true, orderDate: true }
        }
      }
    })
    return NextResponse.json({ suppliers })
  } catch (error) {
    console.error('[GET /api/suppliers]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    if (!body.name) {
      return NextResponse.json({ error: 'Name is required' }, { status: 400 })
    }
    const supplier = await prisma.supplier.create({
      data: {
        name: body.name,
        phone: body.phone || null,
        email: body.email || null,
        address: body.address || null,
        paymentTerms: body.paymentTerms || 'cash',
        notes: body.notes || null,
      }
    })
    return NextResponse.json({ supplier }, { status: 201 })
  } catch (error) {
    console.error('[POST /api/suppliers]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
