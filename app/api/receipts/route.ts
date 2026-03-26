import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

// GET /api/receipts?invoiceId=xxx  OR  ?transactionId=xxx
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const invoiceId = searchParams.get('invoiceId')
    const transactionId = searchParams.get('transactionId')

    const settings = await prisma.businessSettings.findFirst()

    const biz = settings || {
      name: 'My Business', address: '', city: '', country: 'Tanzania',
      phone: '', email: '', tinNumber: '', invoiceNotes: 'Thank you!'
    }

    let body = ''

    if (invoiceId) {
      const invoice = await prisma.invoice.findUnique({
        where: { id: invoiceId },
        include: { items: true, payments: true }
      })
      if (!invoice) return NextResponse.json({ error: 'Not found' }, { status: 404 })

      const balance = invoice.total - invoice.amountPaid
      const lastPayment = invoice.payments[invoice.payments.length - 1]

      body = `
      <div class="receipt-no">Receipt: ${invoice.number}</div>
      <div class="date">${new Date().toLocaleString('en-TZ', { day:'2-digit', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit' })}</div>
      <div class="customer">Customer: <strong>${invoice.customerName}</strong></div>
      <div class="divider">--------------------------------</div>

      <table>
        <thead><tr><th>Item</th><th>Qty</th><th>Amount</th></tr></thead>
        <tbody>
          ${invoice.items.map(i => `<tr>
            <td>${i.description}</td>
            <td class="right">${i.quantity}</td>
            <td class="right">${Math.round(i.total).toLocaleString()}</td>
          </tr>`).join('')}
        </tbody>
      </table>

      <div class="divider">--------------------------------</div>
      <div class="total-row"><span>Subtotal</span><span>${Math.round(invoice.subtotal).toLocaleString()}</span></div>
      ${invoice.taxAmount > 0 ? `<div class="total-row"><span>VAT (${invoice.taxRate}%)</span><span>${Math.round(invoice.taxAmount).toLocaleString()}</span></div>` : ''}
      ${invoice.discount > 0 ? `<div class="total-row"><span>Discount</span><span>- ${Math.round(invoice.discount).toLocaleString()}</span></div>` : ''}
      <div class="total-row grand"><span>TOTAL (TZS)</span><span>${Math.round(invoice.total).toLocaleString()}</span></div>
      <div class="total-row paid"><span>PAID</span><span>${Math.round(invoice.amountPaid).toLocaleString()}</span></div>
      ${balance > 0 ? `<div class="total-row balance"><span>BALANCE</span><span>${Math.round(balance).toLocaleString()}</span></div>` : ''}
      ${lastPayment ? `<div class="pay-method">Payment: ${lastPayment.method.toUpperCase()}${lastPayment.reference ? ' · ' + lastPayment.reference : ''}</div>` : ''}
    `
    } else if (transactionId) {
      const tx = await prisma.transaction.findUnique({ where: { id: transactionId } })
      if (!tx) return NextResponse.json({ error: 'Not found' }, { status: 404 })

      body = `
      <div class="receipt-no">Ref: ${tx.id.slice(-8).toUpperCase()}</div>
      <div class="date">${new Date(tx.date).toLocaleString('en-TZ', { day:'2-digit', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit' })}</div>
      <div class="divider">--------------------------------</div>
      <div class="tx-desc">${tx.description}</div>
      <div class="tx-cat">${tx.category}</div>
      ${tx.counterparty ? `<div class="tx-cat">Party: ${tx.counterparty}</div>` : ''}
      <div class="divider">--------------------------------</div>
      <div class="total-row grand">
        <span>${tx.type.toUpperCase()}</span>
        <span>${Math.round(tx.amount).toLocaleString()} TZS</span>
      </div>
    `
    } else {
      return NextResponse.json({ error: 'Provide invoiceId or transactionId' }, { status: 400 })
    }

    const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<title>Receipt</title>
<style>
  @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;600&display=swap');
  *{box-sizing:border-box;margin:0;padding:0}
  body{
    font-family:'IBM Plex Mono','Courier New',monospace;
    font-size:12px;
    color:#000;
    background:#fff;
    width:302px;
    margin:0 auto;
    padding:16px 12px;
  }
  .biz-name{font-size:15px;font-weight:700;text-align:center;margin-bottom:2px}
  .biz-detail{font-size:10px;text-align:center;color:#444;margin-bottom:2px;line-height:1.4}
  .divider{text-align:center;margin:8px 0;color:#888;font-size:11px}
  .receipt-no{font-size:11px;text-align:center;font-weight:600;margin-bottom:1px}
  .date{font-size:10px;text-align:center;color:#555;margin-bottom:6px}
  .customer{font-size:11px;margin-bottom:4px}
  table{width:100%;border-collapse:collapse;font-size:11px;margin:0}
  th{font-size:10px;font-weight:700;text-transform:uppercase;padding:3px 0;border-bottom:1px dashed #888}
  td{padding:2px 0;vertical-align:top}
  .right{text-align:right}
  .total-row{display:flex;justify-content:space-between;font-size:12px;padding:2px 0}
  .total-row.grand{font-size:14px;font-weight:700;border-top:2px solid #000;margin-top:4px;padding-top:4px}
  .total-row.paid{color:#047857;font-weight:700}
  .total-row.balance{color:#dc2626;font-weight:700}
  .pay-method{font-size:11px;text-align:center;margin-top:6px;color:#555}
  .tx-desc{font-size:13px;font-weight:700;text-align:center;margin:6px 0 2px}
  .tx-cat{font-size:11px;text-align:center;color:#555}
  .thanks{font-size:11px;text-align:center;margin-top:10px;color:#444}
  .powered{font-size:9px;text-align:center;color:#aaa;margin-top:4px}
  @media print{
    body{width:100%;padding:4px}
    @page{size:80mm auto;margin:0}
  }
</style>
</head>
<body>
  <div class="biz-name">${biz.name}</div>
  ${biz.address ? `<div class="biz-detail">${biz.address}${biz.city ? ', ' + biz.city : ''}</div>` : ''}
  ${biz.phone ? `<div class="biz-detail">Tel: ${biz.phone}</div>` : ''}
  ${biz.tinNumber ? `<div class="biz-detail">TIN: ${biz.tinNumber}</div>` : ''}

  <div class="divider">================================</div>

  ${body}

  <div class="divider">================================</div>
  <div class="thanks">${biz.invoiceNotes || 'Thank you for your business!'}</div>
  <div class="powered">Powered by Nexara</div>

  <script>window.onload = () => window.print()</script>
</body>
</html>`

    return new NextResponse(html, { headers: { 'Content-Type': 'text/html' } })
  } catch (error) {
    console.error('[GET /api/receipts]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
