import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getPaymentLogo } from '@/lib/paymentLogos'

export async function GET(_: NextRequest, { params }: { params: { id: string } }) {
  try {
  const [invoice, settings] = await Promise.all([
    prisma.invoice.findUnique({
      where: { id: params.id },
      include: { items: true, payments: true, customer: true }
    }),
    prisma.businessSettings.findFirst()
  ])

  if (!invoice) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const balance = invoice.total - invoice.amountPaid
  const biz = settings || {
    name: 'My Business', address: '', city: '', country: 'Tanzania',
    phone: '', email: '', tinNumber: '', vrn: '',
    bankName: '', bankAccount: '', bankBranch: '',
    invoiceNotes: 'Thank you for your business!', invoiceFooter: ''
  }

  // Build payment rows using bank details from settings
  const paymentRows: string[] = []
  if (biz.bankName) {
    const logo = getPaymentLogo(biz.bankName)
    paymentRows.push(`<div class="pay-row">
      ${logo ? `<img class="pay-logo" src="${logo}" alt="${biz.bankName}">` : ''}
      <div>
        <div class="pay-label">${biz.bankName}</div>
        <div class="pay-detail">
          ${biz.bankAccount ? `Account: <strong>${biz.bankAccount}</strong>` : ''}
          ${biz.bankBranch ? `<br>Branch: ${biz.bankBranch}` : ''}
        </div>
      </div>
    </div>`)
  }

  const statusColors: Record<string, string> = {
    paid: '#047857', partial: '#d97706', overdue: '#dc2626', sent: '#1d4ed8', draft: '#6b7280'
  }
  const statusColor = statusColors[invoice.status] || '#6b7280'
  const statusBg: Record<string, string> = {
    paid: '#d1fae5', partial: '#fef3c7', overdue: '#fee2e2', sent: '#dbeafe', draft: '#f3f4f6'
  }
  const statusBgColor = statusBg[invoice.status] || '#f3f4f6'

  const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<title>Invoice ${invoice.number}</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#111827;background:#fff}
  .page{max-width:800px;margin:0 auto;padding:40px 48px}

  .header{display:flex;justify-content:space-between;align-items:flex-start;padding-bottom:24px;border-bottom:2px solid #111827;margin-bottom:24px}
  .biz-name{font-size:22px;font-weight:700;color:#111827}
  .biz-sub{font-size:11px;color:#6b7280;margin-top:3px;line-height:1.6}
  .inv-title{font-size:30px;font-weight:800;color:#111827;text-align:right;letter-spacing:-1px}
  .inv-number{font-size:12px;color:#6b7280;text-align:right;margin-top:2px;font-family:monospace}
  .status-badge{display:inline-block;padding:3px 12px;border-radius:20px;font-size:10px;font-weight:700;text-transform:uppercase;margin-top:6px;background:${statusBgColor};color:${statusColor}}

  .billing{display:grid;grid-template-columns:1fr 1fr 1fr;gap:20px;margin-bottom:24px}
  .billing-block label{font-size:9px;font-weight:700;color:#9ca3af;text-transform:uppercase;letter-spacing:0.1em;display:block;margin-bottom:5px}
  .billing-block .name{font-size:14px;font-weight:700;color:#111827}
  .billing-block .detail{font-size:11px;color:#4b5563;margin-top:2px;line-height:1.6}

  table{width:100%;border-collapse:collapse;margin-bottom:20px}
  thead tr{background:#111827}
  thead th{padding:8px 12px;text-align:left;font-size:10px;font-weight:600;text-transform:uppercase;letter-spacing:0.05em;color:white}
  thead th:not(:first-child){text-align:right}
  tbody td{padding:9px 12px;border-bottom:1px solid #f3f4f6;font-size:12px;color:#111827}
  tbody td:not(:first-child){text-align:right;font-family:monospace}
  tbody tr:last-child td{border-bottom:none}
  tbody tr:nth-child(even){background:#f9fafb}

  .totals-wrap{display:flex;justify-content:flex-end;margin-bottom:24px}
  .totals-box{width:260px}
  .totals-row{display:flex;justify-content:space-between;padding:5px 0;font-size:12px;border-bottom:1px solid #f3f4f6}
  .totals-row:last-child{border:none}
  .totals-row.grand{font-size:15px;font-weight:700;border-top:2px solid #111827;padding-top:8px;margin-top:4px;border-bottom:none}
  .totals-row.balance{font-size:13px;font-weight:700;color:${balance > 0 ? '#dc2626' : '#047857'}}
  .totals-label{color:#6b7280}
  .totals-val{font-family:monospace;font-weight:600}

  .pay-section{margin-bottom:20px}
  .pay-title{font-size:9px;font-weight:700;color:#9ca3af;text-transform:uppercase;letter-spacing:0.1em;margin-bottom:8px}
  .pay-grid{display:flex;gap:10px;flex-wrap:wrap}
  .pay-row{display:flex;align-items:center;gap:10px;padding:8px 12px;background:#f9fafb;border-radius:8px;border:1px solid #e5e7eb;min-width:160px}
  .pay-logo{width:36px;height:36px;object-fit:contain;flex-shrink:0;background:white;border-radius:6px;padding:2px;border:1px solid #e5e7eb}
  .pay-label{font-size:11px;font-weight:700;color:#374151}
  .pay-detail{font-size:10px;color:#4b5563;line-height:1.5}

  .hist-title{font-size:9px;font-weight:700;color:#9ca3af;text-transform:uppercase;letter-spacing:0.1em;margin-bottom:6px}
  .hist-row{display:flex;justify-content:space-between;font-size:11px;padding:4px 0;border-bottom:1px solid #f3f4f6}

  .tin-strip{background:#f9fafb;border:1px solid #e5e7eb;border-radius:6px;padding:6px 12px;font-size:11px;color:#4b5563;margin-bottom:18px;display:flex;gap:24px}

  .footer{border-top:1px solid #e5e7eb;padding-top:16px;display:flex;justify-content:space-between;align-items:flex-start;margin-top:8px}
  .notes{font-size:11px;color:#6b7280;max-width:380px;line-height:1.7}
  .footer-right{text-align:right;font-size:10px;color:#9ca3af;line-height:1.6}

  @media print{
    body{padding:0}
    .page{padding:16px 24px}
    @page{margin:0.5cm;size:A4}
  }
</style>
</head>
<body>
<div class="page">

  <div class="header">
    <div>
      <div class="biz-name">${biz.name}</div>
      ${biz.address ? `<div class="biz-sub">${biz.address}${biz.city ? ', ' + biz.city : ''}${biz.country ? ', ' + biz.country : ''}</div>` : ''}
      ${biz.phone ? `<div class="biz-sub">Tel: ${biz.phone}${biz.email ? '  |  ' + biz.email : ''}</div>` : ''}
    </div>
    <div style="text-align:right">
      <div class="inv-title">INVOICE</div>
      <div class="inv-number">${invoice.number}</div>
      <div><span class="status-badge">${invoice.status.toUpperCase()}</span></div>
    </div>
  </div>

  ${(biz.tinNumber || biz.vrn) ? `<div class="tin-strip">
    ${biz.tinNumber ? `<span><strong>TIN:</strong> ${biz.tinNumber}</span>` : ''}
    ${biz.vrn ? `<span><strong>VRN:</strong> ${biz.vrn}</span>` : ''}
  </div>` : ''}

  <div class="billing">
    <div class="billing-block">
      <label>Billed To</label>
      <div class="name">${invoice.customerName}</div>
      ${invoice.customer?.phone ? `<div class="detail">Tel: ${invoice.customer.phone}</div>` : ''}
      ${invoice.customer?.email ? `<div class="detail">${invoice.customer.email}</div>` : ''}
      ${invoice.customer?.address ? `<div class="detail">${invoice.customer.address}</div>` : ''}
    </div>
    <div class="billing-block">
      <label>Invoice Details</label>
      <div class="detail"><strong>Issue Date:</strong> ${new Date(invoice.issueDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</div>
      ${invoice.dueDate ? `<div class="detail"><strong>Due Date:</strong> ${new Date(invoice.dueDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</div>` : ''}
    </div>
    <div class="billing-block">
      <label>Payment Summary</label>
      <div class="detail"><strong>Total:</strong> TZS ${Math.round(invoice.total).toLocaleString()}</div>
      <div class="detail" style="color:#047857"><strong>Paid:</strong> TZS ${Math.round(invoice.amountPaid).toLocaleString()}</div>
      <div class="detail" style="color:${balance > 0 ? '#dc2626' : '#047857'}"><strong>Balance:</strong> TZS ${Math.round(balance).toLocaleString()}</div>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th>Description</th>
        <th>Qty</th>
        <th>Unit Price (TZS)</th>
        <th>Total (TZS)</th>
      </tr>
    </thead>
    <tbody>
      ${invoice.items.map((item) => `
      <tr>
        <td>${item.description}</td>
        <td>${item.quantity}</td>
        <td>${Math.round(item.unitPrice).toLocaleString()}</td>
        <td style="font-weight:600">${Math.round(item.total).toLocaleString()}</td>
      </tr>`).join('')}
    </tbody>
  </table>

  <div class="totals-wrap">
    <div class="totals-box">
      <div class="totals-row"><span class="totals-label">Subtotal</span><span class="totals-val">TZS ${Math.round(invoice.subtotal).toLocaleString()}</span></div>
      ${invoice.taxAmount > 0 ? `<div class="totals-row"><span class="totals-label">VAT (${invoice.taxRate}%)</span><span class="totals-val">TZS ${Math.round(invoice.taxAmount).toLocaleString()}</span></div>` : ''}
      ${invoice.discount > 0 ? `<div class="totals-row"><span class="totals-label">Discount</span><span class="totals-val" style="color:#dc2626">- TZS ${Math.round(invoice.discount).toLocaleString()}</span></div>` : ''}
      <div class="totals-row grand"><span>Total</span><span>TZS ${Math.round(invoice.total).toLocaleString()}</span></div>
      <div class="totals-row"><span class="totals-label">Amount Paid</span><span class="totals-val" style="color:#047857">TZS ${Math.round(invoice.amountPaid).toLocaleString()}</span></div>
      <div class="totals-row balance"><span>Balance Due</span><span>TZS ${Math.round(balance).toLocaleString()}</span></div>
    </div>
  </div>

  ${paymentRows.length > 0 ? `
  <div class="pay-section">
    <div class="pay-title">Payment Options</div>
    <div class="pay-grid">${paymentRows.join('')}</div>
  </div>` : ''}

  ${invoice.payments.length > 0 ? `
  <div style="margin-bottom:20px">
    <div class="hist-title">Payment History</div>
    ${invoice.payments.map(p => `
    <div class="hist-row">
      <span>${new Date(p.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })} — ${p.method}${p.reference ? ' (' + p.reference + ')' : ''}</span>
      <span style="color:#047857;font-family:monospace;font-weight:600">TZS ${Math.round(p.amount).toLocaleString()}</span>
    </div>`).join('')}
  </div>` : ''}

  <div class="footer">
    <div class="notes">
      ${biz.invoiceNotes ? `<p style="margin-bottom:4px">${biz.invoiceNotes}</p>` : ''}
      ${biz.invoiceFooter ? `<p style="font-size:10px;color:#9ca3af">${biz.invoiceFooter}</p>` : ''}
      <p style="font-size:10px;color:#9ca3af;margin-top:6px">Generated by Nexara &middot; ${new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</p>
    </div>
    <div class="footer-right">
      ${biz.bankName ? `<strong style="font-size:11px;color:#111827">${biz.bankName}</strong><br>${biz.bankAccount || ''}<br>${biz.bankBranch || ''}` : ''}
    </div>
  </div>

</div>
<script>window.onload = () => window.print()</script>
</body>
</html>`

    return new NextResponse(html, { headers: { 'Content-Type': 'text/html' } })
  } catch (error) {
    console.error('[GET /api/invoices/[id]/pdf]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}