import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function POST(_: NextRequest, { params }: { params: { id: string } }) {
  try {
    const quotation = await prisma.quotation.findUnique({
      where: { id: params.id },
      include: { items: true }
    })

    if (!quotation) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    if (quotation.convertedToInvoiceId) {
      return NextResponse.json({ error: 'Already converted' }, { status: 400 })
    }

    const lastInvoice = await prisma.invoice.findFirst({ orderBy: { number: 'desc' } })
    const num = lastInvoice ? parseInt(lastInvoice.number.split('-')[1] || '0') + 1 : 1
    const invoiceNumber = `INV-${String(num).padStart(4, '0')}`

    const invoice = await prisma.$transaction(async (tx) => {
      const created = await tx.invoice.create({
        data: {
          number: invoiceNumber,
          customerId: quotation.customerId,
          customerName: quotation.customerName,
          status: 'draft',
          subtotal: quotation.subtotal,
          taxRate: quotation.taxRate,
          taxAmount: quotation.taxAmount,
          discount: quotation.discount,
          total: quotation.total,
          amountPaid: 0,
          notes: `Converted from ${quotation.number}`,
          items: {
            create: quotation.items.map(item => ({
              description: item.description,
              inventoryItemId: item.inventoryItemId,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              total: item.total,
            }))
          }
        }
      })

      await tx.quotation.update({
        where: { id: params.id },
        data: { status: 'converted', convertedToInvoiceId: created.id }
      })

      return created
    })

    return NextResponse.json({ invoice })
  } catch (error) {
    console.error('[POST /api/quotations/[id]/convert]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
