import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const type = searchParams.get('type') || 'full'
    const format = searchParams.get('format') || 'json'

    const [transactions, customers, suppliers, inventory, invoices, budgets] = await Promise.all([
      prisma.transaction.findMany({ orderBy: { date: 'desc' } }),
      prisma.customer.findMany({ include: { invoices: true } }),
      prisma.supplier.findMany({ include: { purchaseOrders: true } }),
      prisma.inventoryItem.findMany({ include: { movements: true } }),
      prisma.invoice.findMany({ include: { items: true, payments: true } }),
      prisma.budget.findMany(),
    ])

    const data = {
      exportedAt: new Date().toISOString(),
      transactions,
      customers,
      suppliers,
      inventory,
      invoices,
      budgets,
    }

    if (format === 'json') {
      return new NextResponse(JSON.stringify(data, null, 2), {
        headers: {
          'Content-Type': 'application/json',
          'Content-Disposition': `attachment; filename="nexara-backup-${new Date().toISOString().split('T')[0]}.json"`,
        }
      })
    }

    // CSV for transactions
    if (format === 'csv' && type === 'transactions') {
      const headers = ['Date', 'Type', 'Description', 'Category', 'Amount', 'Currency', 'Counterparty', 'Notes']
      const rows = transactions.map(t => [
        new Date(t.date).toLocaleDateString(),
        t.type,
        `"${t.description.replace(/"/g, '""')}"`,
        t.category,
        t.amount,
        t.currency || 'TZS',
        t.counterparty || '',
        `"${(t.notes || '').replace(/"/g, '""')}"`,
      ])
      const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n')
      return new NextResponse(csv, {
        headers: {
          'Content-Type': 'text/csv',
          'Content-Disposition': `attachment; filename="nexara-transactions-${new Date().toISOString().split('T')[0]}.csv"`,
        }
      })
    }

    if (format === 'csv' && type === 'inventory') {
      const headers = ['Name', 'SKU', 'Category', 'Cost Price', 'Sell Price', 'Quantity', 'Unit', 'Reorder Level', 'Supplier']
      const rows = inventory.map(i => [
        `"${i.name}"`, i.sku || '', `"${i.category}"`,
        i.costPrice, i.sellPrice, i.quantity, i.unit, i.reorderLevel, i.supplier || ''
      ])
      const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n')
      return new NextResponse(csv, {
        headers: {
          'Content-Type': 'text/csv',
          'Content-Disposition': `attachment; filename="nexara-inventory-${new Date().toISOString().split('T')[0]}.csv"`,
        }
      })
    }

    if (format === 'csv' && type === 'customers') {
      const headers = ['Name', 'Phone', 'Email', 'Type', 'Credit Limit', 'Total Invoiced', 'Total Paid']
      const rows = customers.map(c => {
        const totalInvoiced = c.invoices.reduce((s, i) => s + i.total, 0)
        const totalPaid = c.invoices.reduce((s, i) => s + i.amountPaid, 0)
        return [`"${c.name}"`, c.phone || '', c.email || '', c.type, c.creditLimit, totalInvoiced, totalPaid]
      })
      const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n')
      return new NextResponse(csv, {
        headers: {
          'Content-Type': 'text/csv',
          'Content-Disposition': `attachment; filename="nexara-customers-${new Date().toISOString().split('T')[0]}.csv"`,
        }
      })
    }

    return NextResponse.json({ error: 'Invalid format or type' }, { status: 400 })
  } catch (error) {
    console.error('[GET /api/export]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
