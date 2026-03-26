import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const customerId = searchParams.get('customerId')
    const from = searchParams.get('from')
    const to = searchParams.get('to')

    if (!customerId) return NextResponse.json({ error: 'customerId required' }, { status: 400 })

    const customer = await prisma.customer.findUnique({
      where: { id: customerId },
      include: {
        invoices: {
          where: {
            ...(from || to ? {
              issueDate: {
                ...(from ? { gte: new Date(from) } : {}),
                ...(to   ? { lte: new Date(to + 'T23:59:59') } : {}),
              }
            } : {})
          },
          include: { payments: true, items: true },
          orderBy: { issueDate: 'asc' }
        }
      }
    })

    if (!customer) return NextResponse.json({ error: 'Customer not found' }, { status: 404 })

    const settings = await prisma.businessSettings.findFirst()
    const biz = settings || { name: 'My Business', address: '', city: '', country: 'Tanzania', phone: '', email: '', tinNumber: '' }

    const totalInvoiced = customer.invoices.reduce((s, i) => s + i.total, 0)
    const totalPaid     = customer.invoices.reduce((s, i) => s + i.amountPaid, 0)
    const balance       = totalInvoiced - totalPaid

    const periodLabel = from && to
      ? `${new Date(from).toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' })} – ${new Date(to).toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' })}`
      : `As of ${new Date().toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' })}`

    const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<title>Statement — ${customer.name}</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{font-family:Arial,Helvetica,sans-serif;font-size:12px;color:#111827;padding:36px}
  .header{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:24px;padding-bottom:16px;border-bottom:3px solid #6C63FF}
  .biz-name{font-size:20px;font-weight:800;color:#6C63FF;letter-spacing:-0.5px}
  .biz-sub{font-size:10px;color:#6b7280;margin-top:3px;line-height:1.6}
  .doc-title{font-size:18px;font-weight:700;color:#111827;text-align:right}
  .doc-sub{font-size:10px;color:#6b7280;text-align:right;margin-top:3px}
  .info-grid{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:20px}
  .info-block{background:#f9fafb;border-radius:8px;padding:12px 14px;border:1px solid #e5e7eb}
  .info-label{font-size:9px;font-weight:700;color:#6C63FF;text-transform:uppercase;letter-spacing:0.1em;margin-bottom:6px}
  .info-name{font-size:14px;font-weight:700;color:#111827;margin-bottom:3px}
  .info-detail{font-size:11px;color:#4b5563;line-height:1.6}
  .summary{display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px;margin-bottom:20px}
  .sum-card{border-radius:8px;padding:12px 14px;text-align:center}
  .sum-label{font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#6b7280;margin-bottom:6px}
  .sum-val{font-size:16px;font-weight:800;font-family:monospace}
  table{width:100%;border-collapse:collapse;margin-bottom:16px}
  thead tr{background:#111827}
  thead th{padding:8px 10px;text-align:left;font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:white}
  thead th:nth-child(4),thead th:nth-child(5),thead th:nth-child(6){text-align:right}
  tbody td{padding:8px 10px;border-bottom:1px solid #f3f4f6;font-size:11px}
  tbody td:nth-child(4),tbody td:nth-child(5),tbody td:nth-child(6){text-align:right;font-family:monospace}
  tbody tr:last-child td{border-bottom:none}
  tbody tr:nth-child(even){background:#f9fafb}
  .total-row{background:#f0f0f8!important;font-weight:700}
  .status{display:inline-block;padding:2px 7px;border-radius:20px;font-size:9px;font-weight:700;text-transform:uppercase}
  .s-paid{background:#d1fae5;color:#047857}
  .s-partial{background:#fef3c7;color:#d97706}
  .s-overdue{background:#fee2e2;color:#dc2626}
  .s-sent{background:#dbeafe;color:#1d4ed8}
  .s-draft{background:#f3f4f6;color:#6b7280}
  .alert{border-radius:8px;padding:10px 14px;font-size:11px;margin-bottom:14px}
  .alert-warn{background:#fef3c7;border:1px solid rgba(245,158,11,0.4);color:#92400e}
  .alert-ok{background:#d1fae5;border:1px solid rgba(16,185,129,0.4);color:#065f46}
  .footer{border-top:1px solid #e5e7eb;padding-top:12px;display:flex;justify-content:space-between;font-size:10px;color:#9ca3af;margin-top:8px}
  @media print{body{padding:16px 24px}@page{size:A4;margin:0.8cm}}
</style>
</head>
<body>

<div class="header">
  <div>
    <div class="biz-name">${biz.name}</div>
    ${biz.address ? `<div class="biz-sub">${biz.address}${biz.city ? ', ' + biz.city : ''}</div>` : ''}
    ${biz.phone ? `<div class="biz-sub">Tel: ${biz.phone}</div>` : ''}
    ${biz.tinNumber ? `<div class="biz-sub">TIN: ${biz.tinNumber}</div>` : ''}
  </div>
  <div>
    <div class="doc-title">Statement of Account</div>
    <div class="doc-sub">${periodLabel}</div>
  </div>
</div>

<div class="info-grid">
  <div class="info-block">
    <div class="info-label">Statement For</div>
    <div class="info-name">${customer.name}</div>
    ${customer.phone ? `<div class="info-detail">Tel: ${customer.phone}</div>` : ''}
    ${customer.email ? `<div class="info-detail">${customer.email}</div>` : ''}
    ${customer.address ? `<div class="info-detail">${customer.address}</div>` : ''}
  </div>
  <div class="info-block">
    <div class="info-label">Account Summary</div>
    <div class="info-detail">Customer since: ${new Date(customer.createdAt).toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' })}</div>
    <div class="info-detail">Type: ${customer.type.charAt(0).toUpperCase() + customer.type.slice(1)}</div>
    <div class="info-detail">Invoices in period: ${customer.invoices.length}</div>
    ${customer.creditLimit > 0 ? `<div class="info-detail">Credit limit: TZS ${Math.round(customer.creditLimit).toLocaleString()}</div>` : ''}
  </div>
</div>

<div class="summary">
  <div class="sum-card" style="background:#dbeafe">
    <div class="sum-label">Total Invoiced</div>
    <div class="sum-val" style="color:#1d4ed8">TZS ${Math.round(totalInvoiced).toLocaleString()}</div>
  </div>
  <div class="sum-card" style="background:#d1fae5">
    <div class="sum-label">Total Paid</div>
    <div class="sum-val" style="color:#047857">TZS ${Math.round(totalPaid).toLocaleString()}</div>
  </div>
  <div class="sum-card" style="background:${balance > 0 ? '#fef3c7' : '#d1fae5'}">
    <div class="sum-label">Balance Due</div>
    <div class="sum-val" style="color:${balance > 0 ? '#d97706' : '#047857'}">TZS ${Math.round(balance).toLocaleString()}</div>
  </div>
</div>

${customer.invoices.length === 0 ? `<p style="text-align:center;padding:2rem;color:#6b7280">No invoices in this period.</p>` : `
<table>
  <thead>
    <tr>
      <th>Invoice #</th>
      <th>Issue Date</th>
      <th>Due Date</th>
      <th>Total</th>
      <th>Paid</th>
      <th>Balance</th>
      <th>Status</th>
    </tr>
  </thead>
  <tbody>
    ${customer.invoices.map(inv => {
      const invBal = inv.total - inv.amountPaid
      const statusClass = `s-${inv.status}`
      return `<tr>
        <td style="font-family:monospace;font-weight:700">${inv.number || '—'}</td>
        <td>${new Date(inv.issueDate).toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' })}</td>
        <td>${inv.dueDate ? new Date(inv.dueDate).toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' }) : '—'}</td>
        <td>TZS ${Math.round(inv.total).toLocaleString()}</td>
        <td style="color:#047857">TZS ${Math.round(inv.amountPaid).toLocaleString()}</td>
        <td style="color:${invBal > 0 ? '#d97706' : '#047857'};font-weight:700">TZS ${Math.round(invBal).toLocaleString()}</td>
        <td><span class="status ${statusClass}">${inv.status.toUpperCase()}</span></td>
      </tr>`
    }).join('')}
    <tr class="total-row">
      <td colspan="3" style="font-weight:700;font-size:12px">TOTAL</td>
      <td style="font-family:monospace">TZS ${Math.round(totalInvoiced).toLocaleString()}</td>
      <td style="font-family:monospace;color:#047857">TZS ${Math.round(totalPaid).toLocaleString()}</td>
      <td style="font-family:monospace;color:${balance > 0 ? '#d97706' : '#047857'};font-weight:800">TZS ${Math.round(balance).toLocaleString()}</td>
      <td></td>
    </tr>
  </tbody>
</table>`}

${balance > 0
  ? `<div class="alert alert-warn"><strong>Payment Required:</strong> A balance of TZS ${Math.round(balance).toLocaleString()} is outstanding. Please arrange payment at your earliest convenience.</div>`
  : customer.invoices.length > 0
  ? `<div class="alert alert-ok"><strong>Account Clear:</strong> No outstanding balance for this period. Thank you for your prompt payments!</div>`
  : ''}

<div class="footer">
  <span>Generated by Nexara &middot; ${biz.name}</span>
  <span>${new Date().toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' })}</span>
</div>

<script>window.onload = () => window.print()</script>
</body>
</html>`

    return new NextResponse(html, { headers: { 'Content-Type': 'text/html' } })
  } catch (error) {
    console.error('[GET /api/statements]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
