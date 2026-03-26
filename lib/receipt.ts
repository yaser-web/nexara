// Receipt PDF generator
// Call this function to generate and open a printable receipt

export function generateReceiptPDF(data: {
  receiptNumber: string
  customerName?: string
  items: Array<{ description: string; quantity: number; unitPrice: number; total: number }>
  subtotal: number
  tax?: number
  discount?: number
  total: number
  paymentMethod: string
  businessName?: string
  date?: string
  notes?: string
}) {
  const fmt = (n: number) => 'TZS ' + Math.round(n).toLocaleString()
  const biz = data.businessName || 'Nexara Business'
  const date = data.date || new Date().toLocaleString()

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>Receipt ${data.receiptNumber}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Courier New', monospace; font-size: 12px; color: #1a1a1a; max-width: 320px; margin: 0 auto; padding: 20px; }
    .center { text-align: center; }
    .business { font-size: 18px; font-weight: 800; font-family: Arial, sans-serif; color: #6C63FF; }
    .divider { border: none; border-top: 1px dashed #ccc; margin: 10px 0; }
    .row { display: flex; justify-content: space-between; margin: 4px 0; font-size: 11px; }
    .row.total { font-weight: 800; font-size: 14px; border-top: 2px solid #1a1a1a; padding-top: 6px; margin-top: 6px; }
    .row.label { color: #6b6b6b; font-size: 10px; }
    .item-name { flex: 1; }
    .item-qty { margin: 0 8px; color: #6b6b6b; }
    .item-total { font-weight: 700; }
    .thank-you { font-size: 14px; font-weight: 700; font-family: Arial, sans-serif; }
    .receipt-no { font-size: 10px; color: #9a9a9a; }
    @media print { @page { size: 80mm auto; margin: 0; } body { padding: 10px; } }
  </style>
</head>
<body>
  <div class="center" style="margin-bottom: 12px;">
    <div class="business">${biz}</div>
    <div style="font-size:9px;color:#9a9a9a;margin-top:3px">Official Receipt</div>
  </div>

  <hr class="divider">

  <div class="row label"><span>Receipt #</span><span>${data.receiptNumber}</span></div>
  <div class="row label"><span>Date</span><span>${date}</span></div>
  ${data.customerName ? `<div class="row label"><span>Customer</span><span>${data.customerName}</span></div>` : ''}

  <hr class="divider">

  ${data.items.map(item => `
    <div style="margin: 6px 0;">
      <div style="font-weight:700;font-size:11px;">${item.description}</div>
      <div class="row" style="font-size:10px;">
        <span style="color:#6b6b6b">${item.quantity} × ${fmt(item.unitPrice)}</span>
        <span style="font-weight:700">${fmt(item.total)}</span>
      </div>
    </div>
  `).join('')}

  <hr class="divider">

  ${data.subtotal !== data.total ? `<div class="row"><span>Subtotal</span><span>${fmt(data.subtotal)}</span></div>` : ''}
  ${data.tax ? `<div class="row"><span>Tax</span><span>${fmt(data.tax)}</span></div>` : ''}
  ${data.discount ? `<div class="row"><span>Discount</span><span>- ${fmt(data.discount)}</span></div>` : ''}
  <div class="row total"><span>TOTAL</span><span>${fmt(data.total)}</span></div>

  <div class="row" style="margin-top:8px">
    <span style="color:#6b6b6b">Payment</span>
    <span style="text-transform:uppercase;font-weight:700">${data.paymentMethod}</span>
  </div>

  <hr class="divider">

  <div class="center" style="margin-top: 12px;">
    <div class="thank-you">Thank you!</div>
    ${data.notes ? `<div style="font-size:10px;color:#6b6b6b;margin-top:6px">${data.notes}</div>` : ''}
    <div class="receipt-no" style="margin-top:8px">Keep this receipt for your records</div>
  </div>

  <script>window.onload = () => window.print()</script>
</body>
</html>`

  const win = window.open('', '_blank', 'width=400,height=600')
  if (win) {
    win.document.write(html)
    win.document.close()
  }
}
