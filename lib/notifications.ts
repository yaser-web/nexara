import { prisma } from './prisma'

async function sendTelegram(message: string) {
  const config = await prisma.telegramConfig.findFirst({ where: { active: true } })
  if (!config) return
  await fetch(`https://api.telegram.org/bot${config.botToken}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: config.chatId, text: message, parse_mode: 'Markdown' })
  }).catch(() => {})
}

export async function checkAndCreateNotifications() {
  const settings = await prisma.notificationSettings.findFirst()
  if (!settings) return

  const now = new Date()
  const notifications: Array<{ type: string; title: string; message: string; data?: Record<string, unknown> }> = []

  // 1. Low stock alerts
  if (settings.lowStockAlerts) {
    const allItems = await prisma.inventoryItem.findMany().catch(() => [])
    const lowStockItems = allItems.filter(item => item.quantity <= item.reorderLevel)

    for (const item of lowStockItems) {
      if (item.quantity <= item.reorderLevel) {
        const existing = await prisma.notification.findFirst({
          where: {
            type: 'low_stock',
            data: { path: ['itemId'], equals: item.id },
            createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) }
          }
        }).catch(() => null)

        if (!existing) {
          notifications.push({
            type: 'low_stock',
            title: `Low Stock: ${item.name}`,
            message: `${item.name} has only ${item.quantity} ${item.unit} left (minimum: ${item.reorderLevel})`,
            data: { itemId: item.id, itemName: item.name, quantity: item.quantity, reorderLevel: item.reorderLevel }
          })
        }
      }
    }
  }

  // 2. Overdue debt alerts
  if (settings.overdueDebtAlerts) {
    const overdueDebts = await prisma.transaction.findMany({
      where: { type: 'debt', isPaid: false, dueDate: { lt: now } }
    }).catch(() => [])

    for (const debt of overdueDebts) {
      const existing = await prisma.notification.findFirst({
        where: {
          type: 'overdue_debt',
          data: { path: ['debtId'], equals: debt.id },
          createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) }
        }
      }).catch(() => null)

      if (!existing) {
        const daysOverdue = Math.floor((now.getTime() - new Date(debt.dueDate!).getTime()) / 86400000)
        notifications.push({
          type: 'overdue_debt',
          title: `Overdue Debt: ${debt.description}`,
          message: `TZS ${Math.round(debt.amount).toLocaleString()} owed to ${debt.counterparty || 'unknown'} is ${daysOverdue} day${daysOverdue > 1 ? 's' : ''} overdue`,
          data: { debtId: debt.id, amount: debt.amount, daysOverdue, counterparty: debt.counterparty }
        })
      }
    }
  }

  // 3. Overdue invoice alerts
  if (settings.overdueInvoiceAlerts) {
    const overdueInvoices = await prisma.invoice.findMany({
      where: { status: { notIn: ['paid', 'cancelled'] }, dueDate: { lt: now } }
    }).catch(() => [])

    for (const invoice of overdueInvoices) {
      const existing = await prisma.notification.findFirst({
        where: {
          type: 'overdue_invoice',
          data: { path: ['invoiceId'], equals: invoice.id },
          createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) }
        }
      }).catch(() => null)

      if (!existing) {
        const balance = invoice.total - invoice.amountPaid
        const daysOverdue = Math.floor((now.getTime() - new Date(invoice.dueDate!).getTime()) / 86400000)
        notifications.push({
          type: 'overdue_invoice',
          title: `Unpaid Invoice: ${invoice.number}`,
          message: `${invoice.customerName} owes TZS ${Math.round(balance).toLocaleString()} — ${daysOverdue} day${daysOverdue > 1 ? 's' : ''} overdue`,
          data: { invoiceId: invoice.id, customerName: invoice.customerName, balance, daysOverdue }
        })
      }
    }
  }

  // 4. Budget exceeded alerts
  if (settings.budgetAlerts) {
    const budgets = await prisma.budget.findMany({
      where: { endDate: { gte: now }, startDate: { lte: now } }
    }).catch(() => [])

    for (const budget of budgets) {
      const spending = await prisma.transaction.aggregate({
        where: { type: 'expense', category: budget.category, date: { gte: budget.startDate, lte: budget.endDate } },
        _sum: { amount: true }
      }).catch(() => ({ _sum: { amount: 0 } }))

      const spent = spending._sum.amount || 0
      const pct = (spent / budget.amount) * 100

      if (pct >= 90) {
        const existing = await prisma.notification.findFirst({
          where: {
            type: 'budget_alert',
            data: { path: ['budgetId'], equals: budget.id },
            createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) }
          }
        }).catch(() => null)

        if (!existing) {
          notifications.push({
            type: 'budget_alert',
            title: `Budget Alert: ${budget.name}`,
            message: `${budget.name} is at ${Math.round(pct)}% — TZS ${Math.round(spent).toLocaleString()} of TZS ${Math.round(budget.amount).toLocaleString()} used`,
            data: { budgetId: budget.id, budgetName: budget.name, spent, total: budget.amount, percentage: pct }
          })
        }
      }
    }
  }

  // Save all new notifications
  for (const notif of notifications) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const saved = await prisma.notification.create({ data: notif as any }).catch(() => null)
    if (saved && settings.telegramEnabled) {
      const icon = notif.type === 'low_stock' ? '📦' : notif.type === 'overdue_debt' ? '💸' : notif.type === 'overdue_invoice' ? '🧾' : '⚠️'
      await sendTelegram(`${icon} *${notif.title}*\n\n${notif.message}`)
      await prisma.notification.update({ where: { id: saved.id }, data: { sentToTelegram: true } }).catch(() => {})
    }
  }

  return notifications.length
}

export async function sendWeeklyReport() {
  const now = new Date()
  const weekStart = new Date(now.getTime() - 7 * 86400000)

  const [txs, inventory] = await Promise.all([
    prisma.transaction.findMany({ where: { date: { gte: weekStart } } }),
    prisma.inventoryItem.findMany()
  ])

  const sales = txs.filter(t => t.type === 'sale').reduce((s, t) => s + t.amount, 0)
  const expenses = txs.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0)
  const profit = sales - expenses
  const lowStock = inventory.filter(i => i.quantity <= i.reorderLevel)
  const overdueDebts = await prisma.transaction.findMany({ where: { type: 'debt', isPaid: false, dueDate: { lt: now } } })
  const totalDebt = overdueDebts.reduce((s, t) => s + t.amount, 0)

  const message = `📊 *Nexara Weekly Report*
_${weekStart.toLocaleDateString()} — ${now.toLocaleDateString()}_

💰 *Sales:* TZS ${Math.round(sales).toLocaleString()}
💸 *Expenses:* TZS ${Math.round(expenses).toLocaleString()}
📈 *Profit:* TZS ${Math.round(profit).toLocaleString()} (${sales > 0 ? ((profit / sales) * 100).toFixed(1) : 0}%)
📦 *Low Stock Items:* ${lowStock.length}
⚠️ *Overdue Debts:* TZS ${Math.round(totalDebt).toLocaleString()}

${profit >= 0 ? '✅ Profitable week!' : '❗ Loss this week — review expenses'}
${lowStock.length > 0 ? `\n📦 Restock needed: ${lowStock.slice(0, 3).map(i => i.name).join(', ')}` : ''}`

  await sendTelegram(message)

  await prisma.notification.create({
    data: {
      type: 'weekly_report',
      title: 'Weekly Report Sent',
      message: `Week of ${weekStart.toLocaleDateString()} — Sales: TZS ${Math.round(sales).toLocaleString()}, Profit: TZS ${Math.round(profit).toLocaleString()}`,
      sentToTelegram: true,
    }
  })
}
