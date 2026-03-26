const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

async function main() {
  await prisma.transaction.createMany({
    data: [
      { type: 'sale', description: 'Wholesale order - Client A', amount: 850000, category: 'Wholesale', businessUnit: 'Trading', date: new Date('2026-03-18'), counterparty: 'Client A' },
      { type: 'sale', description: 'Retail walk-in sales', amount: 145000, category: 'Retail', businessUnit: 'Shop', date: new Date('2026-03-17') },
      { type: 'sale', description: 'Service contract - Website', amount: 300000, category: 'Services', businessUnit: 'Services', date: new Date('2026-03-16'), counterparty: 'TechCorp Ltd' },
      { type: 'expense', description: 'Staff salaries - March', amount: 420000, category: 'Payroll', date: new Date('2026-03-15') },
      { type: 'expense', description: 'Rent - Shop & Office', amount: 200000, category: 'Rent', date: new Date('2026-03-01') },
      { type: 'expense', description: 'Stock purchase - Electronics', amount: 380000, category: 'Inventory Purchase', date: new Date('2026-03-10') },
      { type: 'expense', description: 'Transport & Delivery', amount: 55000, category: 'Logistics', date: new Date('2026-03-12') },
      { type: 'expense', description: 'Utilities - Electricity & Water', amount: 35000, category: 'Utilities', date: new Date('2026-03-05') },
      { type: 'debt', description: 'Bank loan - Equipment', amount: 1500000, category: 'Bank Loan', date: new Date('2026-02-01'), dueDate: new Date('2027-02-01'), counterparty: 'NMB Bank', isPaid: false },
      { type: 'debt', description: 'Supplier credit - Goods', amount: 280000, category: 'Supplier Credit', date: new Date('2026-03-08'), dueDate: new Date('2026-04-08'), counterparty: 'Supplier XYZ', isPaid: false },
      { type: 'credit', description: 'Advance payment - Client B', amount: 500000, category: 'Customer Advance', date: new Date('2026-03-14'), counterparty: 'Client B' },
      { type: 'credit', description: 'Receivable - Old invoice', amount: 175000, category: 'Accounts Receivable', date: new Date('2026-03-09'), counterparty: 'Client C', dueDate: new Date('2026-03-30') },
    ]
  })

  await prisma.inventoryItem.createMany({
    data: [
      { name: 'Laptop HP 15"', sku: 'TECH-001', category: 'Electronics', businessUnit: 'Trading', costPrice: 650000, sellPrice: 850000, quantity: 12, reorderLevel: 5, unit: 'pcs', supplier: 'Tech Distributors Ltd' },
      { name: 'Samsung Phone A54', sku: 'TECH-002', category: 'Electronics', businessUnit: 'Trading', costPrice: 420000, sellPrice: 550000, quantity: 8, reorderLevel: 5, unit: 'pcs', supplier: 'Tech Distributors Ltd' },
      { name: 'Printer Cartridge Black', sku: 'OFC-001', category: 'Office Supplies', costPrice: 25000, sellPrice: 38000, quantity: 45, reorderLevel: 20, unit: 'pcs', supplier: 'Office World' },
      { name: 'A4 Paper Ream', sku: 'OFC-002', category: 'Office Supplies', costPrice: 8500, sellPrice: 12000, quantity: 3, reorderLevel: 15, unit: 'ream', supplier: 'Office World' },
      { name: 'Bottled Water 1L', sku: 'CONS-001', category: 'Consumables', businessUnit: 'Shop', costPrice: 500, sellPrice: 1000, quantity: 240, reorderLevel: 100, unit: 'pcs', supplier: 'Water Supplier Co' },
      { name: 'Office Chair Ergonomic', sku: 'FURN-001', category: 'Furniture', costPrice: 180000, sellPrice: 250000, quantity: 4, reorderLevel: 2, unit: 'pcs', supplier: 'Furniture House' },
    ]
  })

  console.log('✅ Database seeded successfully')
}

main().catch(e => { console.error(e); process.exit(1) }).finally(() => prisma.$disconnect())