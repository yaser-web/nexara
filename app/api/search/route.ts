import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const q = searchParams.get('q')?.trim()

    if (!q || q.length < 2) return NextResponse.json({ results: [] })

    const [customers, invoices, transactions, inventory, suppliers, purchaseOrders, quotations, budgets] = await Promise.allSettled([
      prisma.customer.findMany({
        where: { OR: [{ name: { contains: q, mode: 'insensitive' } }, { phone: { contains: q, mode: 'insensitive' } }, { email: { contains: q, mode: 'insensitive' } }] },
        take: 5,
      }),
      prisma.invoice.findMany({
        where: { OR: [{ number: { contains: q, mode: 'insensitive' } }, { customerName: { contains: q, mode: 'insensitive' } }] },
        take: 5,
      }),
      prisma.transaction.findMany({
        where: { OR: [{ description: { contains: q, mode: 'insensitive' } }, { counterparty: { contains: q, mode: 'insensitive' } }, { category: { contains: q, mode: 'insensitive' } }] },
        orderBy: { date: 'desc' },
        take: 5,
      }),
      prisma.inventoryItem.findMany({
        where: { OR: [{ name: { contains: q, mode: 'insensitive' } }, { sku: { contains: q, mode: 'insensitive' } }, { category: { contains: q, mode: 'insensitive' } }] },
        take: 5,
      }),
      prisma.supplier.findMany({
        where: { OR: [{ name: { contains: q, mode: 'insensitive' } }, { phone: { contains: q, mode: 'insensitive' } }, { email: { contains: q, mode: 'insensitive' } }] },
        take: 5,
      }),
      prisma.purchaseOrder.findMany({
        where: { OR: [{ number: { contains: q, mode: 'insensitive' } }, { supplierName: { contains: q, mode: 'insensitive' } }] },
        take: 5,
      }),
      prisma.quotation.findMany({
        where: { OR: [{ number: { contains: q, mode: 'insensitive' } }, { customerName: { contains: q, mode: 'insensitive' } }] },
        take: 5,
      }),
      prisma.budget.findMany({
        where: { OR: [{ name: { contains: q, mode: 'insensitive' } }, { category: { contains: q, mode: 'insensitive' } }] },
        take: 3,
      }),
    ])

    const fmt = (n: number) => 'TZS ' + Math.round(n).toLocaleString()

    const results: Array<{
      type: string
      label: string
      sub: string
      href: string
      meta?: string
      icon: string
      color: string
    }> = []

    if (customers.status === 'fulfilled') {
      customers.value.forEach(c => results.push({
        type: 'Customer',
        label: c.name,
        sub: c.phone || c.email || 'No contact info',
        href: '/customers',
        meta: c.type,
        icon: '◎',
        color: 'var(--nx-blue)',
      }))
    }

    if (invoices.status === 'fulfilled') {
      invoices.value.forEach(i => results.push({
        type: 'Invoice',
        label: i.number,
        sub: i.customerName,
        href: '/invoices',
        meta: fmt(i.total),
        icon: '▤',
        color: 'var(--nx-green)',
      }))
    }

    if (transactions.status === 'fulfilled') {
      transactions.value.forEach(t => results.push({
        type: 'Transaction',
        label: t.description,
        sub: t.category + (t.counterparty ? ` · ${t.counterparty}` : ''),
        href: '/log',
        meta: fmt(t.amount),
        icon: t.type === 'sale' ? '+' : t.type === 'expense' ? '-' : '○',
        color: t.type === 'sale' ? 'var(--nx-green)' : t.type === 'expense' ? 'var(--nx-red)' : 'var(--nx-amber)',
      }))
    }

    if (inventory.status === 'fulfilled') {
      inventory.value.forEach(i => results.push({
        type: 'Product',
        label: i.name,
        sub: i.category + (i.sku ? ` · ${i.sku}` : ''),
        href: '/inventory',
        meta: `${i.quantity} ${i.unit}`,
        icon: '▦',
        color: 'var(--nx-accent)',
      }))
    }

    if (suppliers.status === 'fulfilled') {
      suppliers.value.forEach(s => results.push({
        type: 'Supplier',
        label: s.name,
        sub: s.phone || s.email || 'No contact info',
        href: '/suppliers',
        meta: s.paymentTerms,
        icon: '◉',
        color: 'var(--nx-amber)',
      }))
    }

    if (purchaseOrders.status === 'fulfilled') {
      purchaseOrders.value.forEach(p => results.push({
        type: 'Purchase Order',
        label: p.number,
        sub: p.supplierName,
        href: '/purchase-orders',
        meta: fmt(p.total),
        icon: '↓',
        color: 'var(--nx-amber)',
      }))
    }

    if (quotations.status === 'fulfilled') {
      quotations.value.forEach(q => results.push({
        type: 'Quotation',
        label: q.number,
        sub: q.customerName,
        href: '/quotations',
        meta: fmt(q.total),
        icon: '◇',
        color: 'var(--nx-blue)',
      }))
    }

    if (budgets.status === 'fulfilled') {
      budgets.value.forEach(b => results.push({
        type: 'Budget',
        label: b.name,
        sub: b.category,
        href: '/budgets',
        meta: fmt(b.amount),
        icon: '◎',
        color: 'var(--nx-accent)',
      }))
    }

    return NextResponse.json({ results, total: results.length })
  } catch (error) {
    console.error('[GET /api/search]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
