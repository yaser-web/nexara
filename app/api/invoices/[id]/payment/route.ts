import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { amount, method, reference, notes } = await req.json()

    if (!amount || amount <= 0) {
      return NextResponse.json({ error: 'Valid amount required' }, { status: 400 })
    }

    const invoice = await prisma.invoice.findUnique({ where: { id: params.id } })
    if (!invoice) return NextResponse.json({ error: 'Invoice not found' }, { status: 404 })

    const parsedAmount = parseFloat(amount)

    const updated = await prisma.$transaction(async (tx) => {
      // Record the payment
      await tx.invoicePayment.create({
        data: {
          invoiceId: params.id,
          amount: parsedAmount,
          method: method || 'cash',
          reference: reference || null,
          notes: notes || null,
          date: new Date(),
        }
      })

      // Use atomic increment to avoid race conditions with concurrent payments
      const refreshed = await tx.invoice.update({
        where: { id: params.id },
        data: { amountPaid: { increment: parsedAmount } },
      })

      // Derive status from the now-accurate amountPaid
      let newStatus = refreshed.status
      if (refreshed.amountPaid >= refreshed.total) {
        newStatus = 'paid'
      } else if (refreshed.amountPaid > 0) {
        newStatus = 'partial'
      }

      const result = await tx.invoice.update({
        where: { id: params.id },
        data: { status: newStatus },
        include: { items: true, payments: true }
      })

      // Log as a transaction so it shows in cash flow
      await tx.transaction.create({
        data: {
          type: 'sale',
          description: `Payment received — ${invoice.number} (${method || 'cash'})`,
          amount: parsedAmount,
          category: 'Invoice Payment',
          date: new Date(),
          counterparty: invoice.customerName,
          notes: reference || null,
        }
      })

      return result
    })

    return NextResponse.json({ invoice: updated })
  } catch (error) {
    console.error('[POST /api/invoices/[id]/payment]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
