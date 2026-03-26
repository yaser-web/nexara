import { prisma } from './prisma'
import { startOfMonth, endOfMonth, subMonths } from 'date-fns'

export async function getBusinessSnapshot() {
  const now = new Date()
  const thisMonthStart = startOfMonth(now)
  const thisMonthEnd = endOfMonth(now)
  const lastMonthStart = startOfMonth(subMonths(now, 1))
  const lastMonthEnd = endOfMonth(subMonths(now, 1))

  // Run all queries in parallel — aggregates at DB level instead of loading all rows
  const [
    salesAgg, expensesAgg, debtsAgg, creditsAgg,
    overdueDebtsList, overdueCreditsList,
    debtsList, creditsList,
    recentTxs,
    thisMonthTx, lastMonthTx,
    inventory,
  ] = await Promise.all([
    // All-time aggregates (no data transfer — just numbers)
    prisma.transaction.aggregate({ where: { type: 'sale' }, _sum: { amount: true }, _count: { id: true } }),
    prisma.transaction.aggregate({ where: { type: 'expense' }, _sum: { amount: true } }),
    prisma.transaction.aggregate({ where: { type: 'debt', isPaid: false }, _sum: { amount: true } }),
    prisma.transaction.aggregate({ where: { type: 'credit' }, _sum: { amount: true } }),

    // Overdue items — targeted queries with minimal select
    prisma.transaction.findMany({
      where: { type: 'debt', isPaid: false, dueDate: { lt: now } },
      select: { description: true, amount: true, dueDate: true, counterparty: true },
    }),
    prisma.transaction.findMany({
      where: { type: 'credit', dueDate: { lt: now } },
      select: { description: true, amount: true, dueDate: true, counterparty: true },
    }),

    // Lists for AI context — fetch only unpaid debts and credits, not everything
    prisma.transaction.findMany({
      where: { type: 'debt', isPaid: false },
      select: { description: true, amount: true, dueDate: true, counterparty: true },
      take: 100,
    }),
    prisma.transaction.findMany({
      where: { type: 'credit' },
      select: { description: true, amount: true, dueDate: true, counterparty: true },
      take: 100,
    }),

    // Recent transactions for display
    prisma.transaction.findMany({
      orderBy: { date: 'desc' },
      take: 20,
      select: { type: true, description: true, amount: true, date: true, category: true, counterparty: true },
    }),

    // Month-scoped transactions (small sets — fine to load)
    prisma.transaction.findMany({
      where: { date: { gte: thisMonthStart, lte: thisMonthEnd } },
    }),
    prisma.transaction.findMany({
      where: { date: { gte: lastMonthStart, lte: lastMonthEnd } },
    }),

    // Inventory — no movements needed for snapshot
    prisma.inventoryItem.findMany(),
  ])

  const calcMetrics = (txs: typeof thisMonthTx) => ({
    totalSales:    txs.filter(t => t.type === 'sale').reduce((s, t) => s + t.amount, 0),
    totalExpenses: txs.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0),
    totalDebts:    txs.filter(t => t.type === 'debt' && !t.isPaid).reduce((s, t) => s + t.amount, 0),
    totalCredits:  txs.filter(t => t.type === 'credit').reduce((s, t) => s + t.amount, 0),
    saleCount:     txs.filter(t => t.type === 'sale').length,
  })

  const current  = calcMetrics(thisMonthTx)
  const previous = calcMetrics(lastMonthTx)

  // All-time metrics from DB aggregates (no in-memory summation of every row)
  const allTime = {
    totalSales:    salesAgg._sum.amount    ?? 0,
    totalExpenses: expensesAgg._sum.amount ?? 0,
    totalDebts:    debtsAgg._sum.amount    ?? 0,
    totalCredits:  creditsAgg._sum.amount  ?? 0,
    saleCount:     salesAgg._count.id      ?? 0,
  }

  // Inventory — single pass for all three metrics
  let inventoryValue = 0, inventoryRetailValue = 0
  const lowStockItems = []
  const topCandidates: typeof inventory = []

  for (const i of inventory) {
    inventoryValue       += i.costPrice  * i.quantity
    inventoryRetailValue += i.sellPrice  * i.quantity
    if (i.quantity <= i.reorderLevel) lowStockItems.push(i)
    topCandidates.push(i)
  }

  // Top items by potential margin value — partial sort is faster but JS sort is fine for typical inventory sizes
  const topItems = topCandidates
    .sort((a, b) => (b.sellPrice - b.costPrice) * b.quantity - (a.sellPrice - a.costPrice) * a.quantity)
    .slice(0, 5)
    .map(i => ({
      name: i.name, quantity: i.quantity, costPrice: i.costPrice,
      sellPrice: i.sellPrice, margin: ((i.sellPrice - i.costPrice) / i.costPrice * 100).toFixed(1) + '%'
    }))

  return {
    period: {
      current: `${thisMonthStart.toDateString()} - ${now.toDateString()}`,
      generated: now.toISOString()
    },
    thisMonth: {
      ...current,
      profit: current.totalSales - current.totalExpenses,
      cashFlow: current.totalSales + current.totalCredits - current.totalExpenses,
      transactions: thisMonthTx.length
    },
    lastMonth: {
      ...previous,
      profit: previous.totalSales - previous.totalExpenses,
    },
    allTime: {
      ...allTime,
      profit: allTime.totalSales - allTime.totalExpenses,
      netCashFlow: allTime.totalSales + allTime.totalCredits - allTime.totalExpenses - allTime.totalDebts
    },
    debts: {
      total: allTime.totalDebts,
      overdue: overdueDebtsList.map(d => ({
        description: d.description,
        amount: d.amount,
        dueDate: d.dueDate,
        counterparty: d.counterparty,
        daysOverdue: d.dueDate
          ? Math.floor((now.getTime() - new Date(d.dueDate).getTime()) / 86400000)
          : null
      })),
      list: debtsList.map(d => ({
        description: d.description, amount: d.amount, dueDate: d.dueDate, counterparty: d.counterparty
      }))
    },
    credits: {
      total: allTime.totalCredits,
      overdue: overdueCreditsList.map(c => ({
        description: c.description, amount: c.amount, dueDate: c.dueDate, counterparty: c.counterparty
      })),
      list: creditsList.map(c => ({
        description: c.description, amount: c.amount, dueDate: c.dueDate, counterparty: c.counterparty
      }))
    },
    inventory: {
      totalItems: inventory.length,
      totalStockValue: inventoryValue,
      totalRetailValue: inventoryRetailValue,
      potentialProfit: inventoryRetailValue - inventoryValue,
      lowStockCount: lowStockItems.length,
      lowStockItems: lowStockItems.map(i => ({
        name: i.name, sku: i.sku, quantity: i.quantity, reorderLevel: i.reorderLevel,
        category: i.category, supplier: i.supplier
      })),
      topItems,
    },
    salesByCategory: Object.entries(
      thisMonthTx
        .filter(t => t.type === 'sale')
        .reduce((acc, t) => ({ ...acc, [t.category]: (acc[t.category] || 0) + t.amount }), {} as Record<string, number>)
    ).map(([category, amount]) => ({ category, amount })),
    expensesByCategory: Object.entries(
      thisMonthTx
        .filter(t => t.type === 'expense')
        .reduce((acc, t) => ({ ...acc, [t.category]: (acc[t.category] || 0) + t.amount }), {} as Record<string, number>)
    ).map(([category, amount]) => ({ category, amount })),
    recentTransactions: recentTxs.map(t => ({
      type: t.type, description: t.description, amount: t.amount,
      date: t.date, category: t.category, counterparty: t.counterparty
    }))
  }
}
