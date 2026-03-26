'use client'
// =============================================================================
// CSS GLOBALS NOTE — globals.css already handles all base styles via CSS vars.
// All .card, .btn, .metric-card, .data-table, .form-group, .badge, .alert-bar,
// .page-header, .tab-bar classes are restyled for light-mode in globals.css.
// No additional CSS additions required for this page.
// =============================================================================
import { useEffect, useState } from 'react'
import Loading from '@/components/Loading'

const fmt = (n: number) => 'TZS ' + Math.round(n).toLocaleString()
const fmtShort = (n: number) => {
  if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M'
  if (n >= 1000) return (n / 1000).toFixed(0) + 'K'
  return Math.round(n).toString()
}

interface LineItem {
  description: string
  inventoryItemId?: string
  quantity: number
  unitPrice: number
  total: number
}

interface Payment {
  id: string
  amount: number
  method: string
  reference?: string
  date: string
  notes?: string
}

interface Invoice {
  id: string
  number: string
  customerName: string
  status: string
  issueDate: string
  dueDate?: string
  total: number
  amountPaid: number
  subtotal: number
  taxRate: number
  taxAmount: number
  discount: number
  notes?: string
  items: LineItem[]
  payments: Payment[]
  customer?: { id: string; name: string; phone?: string; address?: string }
}

interface Customer { id: string; name: string; phone?: string; type: string }
interface InventoryItem { id: string; name: string; sellPrice: number; quantity: number; unit: string }

const STATUS_STYLE: Record<string, { color: string; bg: string }> = {
  draft:     { color: 'var(--nx-text2)',  bg: 'var(--nx-surface2)' },
  sent:      { color: 'var(--nx-blue)',   bg: 'var(--nx-blue-dim)' },
  paid:      { color: 'var(--nx-green)',  bg: 'var(--nx-green-dim)' },
  partial:   { color: 'var(--nx-amber)',  bg: 'var(--nx-amber-dim)' },
  overdue:   { color: 'var(--nx-red)',    bg: 'var(--nx-red-dim)' },
  cancelled: { color: 'var(--nx-text3)', bg: 'var(--nx-surface2)' },
}

export default function InvoicesPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])
  const [inventory, setInventory] = useState<InventoryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'list' | 'create' | 'view'>('list')
  const [selected, setSelected] = useState<Invoice | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [paymentForm, setPaymentForm] = useState({ amount: '', method: 'cash', reference: '', notes: '' })
  const [recordingPayment, setRecordingPayment] = useState(false)
  const [paymentError, setPaymentError] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')

  const [form, setForm] = useState({
    customerId: '', customerName: '', dueDate: '',
    taxRate: '0', discount: '0', notes: '',
    isCredit: false, deliveryAddress: '',
  })
  const [lineItems, setLineItems] = useState<LineItem[]>([
    { description: '', quantity: 1, unitPrice: 0, total: 0 }
  ])

  const load = async () => {
    try {
      const invData = await fetch('/api/invoices').then(r => r.json()).catch(() => ({ invoices: [] }))
      setInvoices(invData.invoices || [])
    } catch {}
    try {
      const custData = await fetch('/api/customers').then(r => r.json()).catch(() => ({ customers: [] }))
      setCustomers(custData.customers || [])
    } catch {}
    try {
      const stockData = await fetch('/api/inventory').then(r => r.json()).catch(() => ({ items: [] }))
      setInventory(stockData.items || [])
    } catch {}
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const updateLineItem = (idx: number, field: string, value: string | number) => {
    setLineItems(prev => {
      const updated = [...prev]
      updated[idx] = { ...updated[idx], [field]: value }
      if (field === 'quantity' || field === 'unitPrice') {
        updated[idx].total = Number(updated[idx].quantity) * Number(updated[idx].unitPrice)
      }
      if (field === 'inventoryItemId') {
        const item = inventory.find(i => i.id === value)
        if (item) {
          updated[idx].description = item.name
          updated[idx].unitPrice = item.sellPrice
          updated[idx].total = updated[idx].quantity * item.sellPrice
          updated[idx].inventoryItemId = item.id
        }
      }
      return updated
    })
  }

  const subtotal = lineItems.reduce((s, i) => s + i.total, 0)
  const taxAmount = subtotal * (parseFloat(form.taxRate) / 100)
  const total = subtotal + taxAmount - parseFloat(form.discount || '0')

  const createInvoice = async () => {
    if (!form.customerName || lineItems.every(i => !i.description)) return
    setSaving(true)
    setSaveError('')
    const notes = [
      form.notes,
      form.isCredit ? '⚠ CREDIT SALE — Payment due on agreed date' : '',
      form.deliveryAddress ? `📦 Deliver to: ${form.deliveryAddress}` : '',
    ].filter(Boolean).join('\n')

    try {
      const res = await fetch('/api/invoices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerId: form.customerId || undefined,
          customerName: form.customerName,
          dueDate: form.dueDate || undefined,
          taxRate: parseFloat(form.taxRate),
          discount: parseFloat(form.discount),
          notes,
          items: lineItems.filter(i => i.description),
        })
      })
      if (res.ok) {
        const data = await res.json()
        load()
        setSelected(data.invoice)
        setActiveTab('view')
        setLineItems([{ description: '', quantity: 1, unitPrice: 0, total: 0 }])
        setForm({ customerId: '', customerName: '', dueDate: '', taxRate: '0', discount: '0', notes: '', isCredit: false, deliveryAddress: '' })
      } else {
        const data = await res.json().catch(() => ({}))
        setSaveError(data.error || 'Failed to create invoice. Please try again.')
      }
    } catch {
      setSaveError('Network error. Please check your connection and try again.')
    }
    setSaving(false)
  }

  const recordPayment = async () => {
    if (!selected || !paymentForm.amount) return
    setRecordingPayment(true)
    setPaymentError('')
    try {
      const res = await fetch(`/api/invoices/${selected.id}/payment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...paymentForm, amount: parseFloat(paymentForm.amount) })
      })
      if (res.ok) {
        const data = await res.json()
        setSelected(data.invoice)
        load()
        setPaymentForm({ amount: '', method: 'cash', reference: '', notes: '' })
      } else {
        const data = await res.json().catch(() => ({}))
        setPaymentError(data.error || 'Failed to record payment. Please try again.')
      }
    } catch {
      setPaymentError('Network error. Please check your connection and try again.')
    }
    setRecordingPayment(false)
  }

  const openPDF = (inv: Invoice) => window.open(`/api/invoices/${inv.id}/pdf`, '_blank')
  const printReceipt = (inv: Invoice) => window.open(`/api/receipts?invoiceId=${inv.id}`, '_blank')
  const shareWhatsApp = (inv: Invoice) => {
    const msg = `Hi ${inv.customerName},\n\nPlease find your invoice details below:\n\nInvoice: ${inv.number}\nAmount: ${fmt(inv.total)}\nBalance Due: ${fmt(inv.total - inv.amountPaid)}\n${inv.dueDate ? `Due Date: ${new Date(inv.dueDate).toLocaleDateString()}` : ''}\n\nThank you for your business!`
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank')
  }
  const shareTelegram = (inv: Invoice) => {
    const msg = `Invoice ${inv.number}\nCustomer: ${inv.customerName}\nAmount: ${fmt(inv.total)}\nBalance: ${fmt(inv.total - inv.amountPaid)}`
    window.open(`https://t.me/share/url?text=${encodeURIComponent(msg)}`, '_blank')
  }

  const totalInvoiced = invoices.reduce((s, i) => s + i.total, 0)
  const totalPaid = invoices.reduce((s, i) => s + i.amountPaid, 0)
  const totalOutstanding = totalInvoiced - totalPaid
  const creditSales = invoices.filter(i => i.notes?.includes('CREDIT SALE')).length

  const filtered = statusFilter === 'all' ? invoices : invoices.filter(i => i.status === statusFilter)

  if (loading) return <Loading />

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Invoices</div>
          <div className="page-sub">Create, send and track customer invoices — cash and credit sales</div>
        </div>
        <button className="btn btn-primary" onClick={() => setActiveTab('create')}>+ New Invoice</button>
      </div>

      <div className="metric-grid">
        {[
          { label: 'Total Invoiced', value: fmtShort(totalInvoiced), color: 'blue', sub: `${invoices.length} invoices` },
          { label: 'Collected', value: fmtShort(totalPaid), color: 'green', sub: 'Cash received' },
          { label: 'Outstanding', value: fmtShort(totalOutstanding), color: 'amber', sub: 'Yet to collect' },
          { label: 'Credit Sales', value: creditSales.toString(), color: 'red', sub: 'Pay later invoices' },
        ].map(m => (
          <div key={m.label} className={`metric-card ${m.color}`}>
            <div className="metric-label">{m.label}</div>
            <div className={`metric-value ${m.color}`}>TZS {m.value}</div>
            <div className="metric-sub">{m.sub}</div>
          </div>
        ))}
      </div>

      <div className="tab-bar">
        {[['list', 'All Invoices'], ['create', 'Create Invoice'], ...(selected ? [['view', selected.number]] : [])].map(([k, v]) => (
          <div key={k} className={`tab ${activeTab === k ? 'active' : ''}`} onClick={() => setActiveTab(k as 'list' | 'create' | 'view')}>{v}</div>
        ))}
      </div>

      {activeTab === 'list' && (
        <div className="card">
          <div className="card-header">
            <h3>Invoice List</h3>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {['all', 'draft', 'sent', 'partial', 'paid', 'overdue'].map(s => (
                <button key={s} onClick={() => setStatusFilter(s)} style={{
                  padding: '4px 10px', fontSize: 11, fontWeight: statusFilter === s ? 700 : 400,
                  borderRadius: 20, cursor: 'pointer', fontFamily: 'var(--nx-font)',
                  background: statusFilter === s ? (STATUS_STYLE[s]?.bg || 'var(--nx-blue-dim)') : 'var(--nx-surface2)',
                  color: statusFilter === s ? (STATUS_STYLE[s]?.color || 'var(--nx-blue)') : 'var(--nx-text2)',
                  border: 'none', textTransform: 'capitalize',
                }}>{s}</button>
              ))}
            </div>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table" style={{ minWidth: 680 }}>
              <thead>
                <tr><th>Invoice #</th><th>Customer</th><th>Date</th><th>Due</th><th style={{ textAlign: 'right' }}>Total</th><th style={{ textAlign: 'right' }}>Balance</th><th>Status</th><th></th></tr>
              </thead>
              <tbody>
                {filtered.map(inv => {
                  const ss = STATUS_STYLE[inv.status] || STATUS_STYLE.draft
                  const balance = inv.total - inv.amountPaid
                  const isCredit = inv.notes?.includes('CREDIT SALE')
                  return (
                    <tr key={inv.id}>
                      <td>
                        <div style={{ fontFamily: 'var(--nx-mono)', fontSize: 12, fontWeight: 600 }}>{inv.number}</div>
                        {isCredit && <div style={{ fontSize: 10, color: 'var(--nx-red)', fontWeight: 600 }}>CREDIT</div>}
                      </td>
                      <td style={{ fontSize: 13 }}>{inv.customerName}</td>
                      <td style={{ fontSize: 12, color: 'var(--nx-text2)' }}>{new Date(inv.issueDate).toLocaleDateString()}</td>
                      <td style={{ fontSize: 12, color: inv.status === 'overdue' ? 'var(--nx-red)' : 'var(--nx-text2)' }}>
                        {inv.dueDate ? new Date(inv.dueDate).toLocaleDateString() : '—'}
                      </td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--nx-mono)', fontSize: 12, color: 'var(--nx-blue)', fontWeight: 600 }}>{fmt(inv.total)}</td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--nx-mono)', fontSize: 12, color: balance > 0 ? 'var(--nx-red)' : 'var(--nx-green)', fontWeight: 600 }}>
                        {balance > 0 ? fmt(balance) : '✓ Paid'}
                      </td>
                      <td><span style={{ fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 20, textTransform: 'uppercase', background: ss.bg, color: ss.color }}>{inv.status}</span></td>
                      <td>
                        <div style={{ display: 'flex', gap: 4 }}>
                          <button className="btn btn-sm" onClick={() => { setSelected(inv); setActiveTab('view') }}>View</button>
                          <button className="btn btn-sm" onClick={() => openPDF(inv)} title="Print Invoice PDF">PDF</button>
                          <button className="btn btn-sm" onClick={() => printReceipt(inv)} title="Print Receipt" style={{ color: 'var(--nx-green)' }}>🧾</button>
                          <button className="btn btn-sm" onClick={() => shareWhatsApp(inv)} title="Share on WhatsApp" style={{ color: '#25D366', borderColor: '#25D366' }}>W</button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
                {filtered.length === 0 && (
                  <tr><td colSpan={8} style={{ textAlign: 'center', color: 'var(--nx-text3)', padding: '2rem' }}>No invoices found</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'create' && (
        <div className="card">
          <div className="card-header"><h3>New Invoice</h3></div>
          <div className="card-body">
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Customer</label>
                <select value={form.customerId} onChange={e => {
                  const c = customers.find(c => c.id === e.target.value)
                  setForm(f => ({ ...f, customerId: e.target.value, customerName: c?.name || '' }))
                }}>
                  <option value="">Select customer...</option>
                  {customers.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Or type name (walk-in)</label>
                <input type="text" placeholder="Walk-in customer" value={form.customerName} onChange={e => setForm(f => ({ ...f, customerName: e.target.value, customerId: '' }))} />
              </div>
            </div>

            <div style={{ display: 'flex', gap: 12, marginBottom: '1rem', padding: '10px 12px', background: 'var(--nx-surface2)', borderRadius: 'var(--radius-md)' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 13 }}>
                <input type="checkbox" checked={form.isCredit} onChange={e => setForm(f => ({ ...f, isCredit: e.target.checked }))} style={{ width: 'auto', accentColor: 'var(--nx-red)' }} />
                <span style={{ color: form.isCredit ? 'var(--nx-red)' : 'var(--nx-text)' }}>Credit Sale (pay later)</span>
              </label>
              <div style={{ flex: 1 }}>
                <input type="text" placeholder="Delivery address (optional)" value={form.deliveryAddress} onChange={e => setForm(f => ({ ...f, deliveryAddress: e.target.value }))} style={{ fontSize: 12 }} />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Due Date</label>
                <input type="date" value={form.dueDate} onChange={e => setForm(f => ({ ...f, dueDate: e.target.value }))} />
              </div>
              <div className="form-group">
                <label className="form-label">Tax Rate (%)</label>
                <input type="number" placeholder="0" value={form.taxRate} onChange={e => setForm(f => ({ ...f, taxRate: e.target.value }))} />
              </div>
            </div>

            <div style={{ marginBottom: '1rem' }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--nx-text3)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.08em' }}>Items</div>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ background: 'var(--nx-surface2)' }}>
                    <th style={{ padding: '6px 8px', fontSize: 10, textAlign: 'left', color: 'var(--nx-text3)', fontWeight: 700, textTransform: 'uppercase' }}>Description</th>
                    <th style={{ padding: '6px 8px', fontSize: 10, textAlign: 'right', color: 'var(--nx-text3)', fontWeight: 700, textTransform: 'uppercase', width: 80 }}>Qty</th>
                    <th style={{ padding: '6px 8px', fontSize: 10, textAlign: 'right', color: 'var(--nx-text3)', fontWeight: 700, textTransform: 'uppercase', width: 140 }}>Unit Price</th>
                    <th style={{ padding: '6px 8px', fontSize: 10, textAlign: 'right', color: 'var(--nx-text3)', fontWeight: 700, textTransform: 'uppercase', width: 140 }}>Total</th>
                    <th style={{ width: 30 }}></th>
                  </tr>
                </thead>
                <tbody>
                  {lineItems.map((item, idx) => (
                    <tr key={idx}>
                      <td style={{ padding: '4px 4px 4px 0' }}>
                        <select value={item.inventoryItemId || ''} onChange={e => updateLineItem(idx, 'inventoryItemId', e.target.value)} style={{ marginBottom: 4, fontSize: 12 }}>
                          <option value="">Select from inventory...</option>
                          {inventory.map(i => <option key={i.id} value={i.id}>{i.name} — TZS {i.sellPrice.toLocaleString()} ({i.quantity} {i.unit})</option>)}
                        </select>
                        <input type="text" placeholder="Or type description" value={item.description} onChange={e => updateLineItem(idx, 'description', e.target.value)} style={{ fontSize: 12 }} />
                      </td>
                      <td style={{ padding: '4px' }}>
                        <input type="number" value={item.quantity} onChange={e => updateLineItem(idx, 'quantity', parseFloat(e.target.value) || 0)} style={{ textAlign: 'right', fontSize: 12 }} />
                      </td>
                      <td style={{ padding: '4px' }}>
                        <input type="number" value={item.unitPrice} onChange={e => updateLineItem(idx, 'unitPrice', parseFloat(e.target.value) || 0)} style={{ textAlign: 'right', fontSize: 12 }} />
                      </td>
                      <td style={{ padding: '4px', textAlign: 'right', fontFamily: 'var(--nx-mono)', fontSize: 12, color: 'var(--nx-blue)' }}>{fmt(item.total)}</td>
                      <td>
                        <button onClick={() => setLineItems(prev => prev.filter((_, i) => i !== idx))} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--nx-text3)', fontSize: 16 }}>×</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <button className="btn btn-sm" style={{ marginTop: 8 }} onClick={() => setLineItems(prev => [...prev, { description: '', quantity: 1, unitPrice: 0, total: 0 }])}>
                + Add Line
              </button>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '1rem' }}>
              <div style={{ width: 280 }}>
                {[['Subtotal', fmt(subtotal)], [`Tax (${form.taxRate}%)`, fmt(taxAmount)], ['Discount', `- ${fmt(parseFloat(form.discount || '0'))}`]].map(([label, value]) => (
                  <div key={label} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', fontSize: 13, color: 'var(--nx-text2)', borderBottom: '1px solid var(--nx-border)' }}>
                    <span>{label}</span><span style={{ fontFamily: 'var(--nx-mono)' }}>{value}</span>
                  </div>
                ))}
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', fontSize: 16, fontWeight: 700 }}>
                  <span>Total</span>
                  <span style={{ fontFamily: 'var(--nx-mono)', color: 'var(--nx-blue)' }}>{fmt(total)}</span>
                </div>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Notes</label>
              <textarea rows={2} value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} placeholder="Payment terms, thank you note, etc." />
            </div>
            {saveError && (
              <div style={{ padding: '10px 12px', background: 'var(--nx-red-dim)', border: '1px solid var(--nx-red)', borderRadius: 'var(--radius-md)', color: 'var(--nx-red)', fontSize: 13, marginBottom: '0.75rem' }}>
                {saveError}
              </div>
            )}
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn btn-primary" style={{ flex: 1, justifyContent: 'center', padding: 10 }} onClick={createInvoice} disabled={saving}>
                {saving ? 'Creating...' : 'Create Invoice'}
              </button>
              <button className="btn" onClick={() => setActiveTab('list')}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'view' && selected && (
        <div className="two-col" style={{ alignItems: 'start' }}>
          <div className="card">
            <div className="card-header">
              <div>
                <h3>{selected.number}</h3>
                <div style={{ fontSize: 11, color: 'var(--nx-text3)', marginTop: 2 }}>{new Date(selected.issueDate).toLocaleDateString()}</div>
              </div>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                <span style={{ fontSize: 10, fontWeight: 700, padding: '3px 10px', borderRadius: 20, textTransform: 'uppercase', background: STATUS_STYLE[selected.status]?.bg, color: STATUS_STYLE[selected.status]?.color }}>
                  {selected.status}
                </span>
                <button className="btn btn-sm" onClick={() => openPDF(selected)} title="Print / Save PDF">🖨 PDF</button>
                <button className="btn btn-sm" onClick={() => printReceipt(selected)} title="Print Receipt" style={{ color: 'var(--nx-green)', borderColor: 'var(--nx-green)' }}>🧾 Receipt</button>
                <button className="btn btn-sm" onClick={() => shareWhatsApp(selected)} style={{ color: '#25D366', borderColor: '#25D366' }}>WhatsApp</button>
                <button className="btn btn-sm" onClick={() => shareTelegram(selected)} style={{ color: 'var(--nx-blue)', borderColor: 'var(--nx-blue)' }}>Telegram</button>
              </div>
            </div>
            <div className="card-body">
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1.5rem' }}>
                <div>
                  <div style={{ fontSize: 11, color: 'var(--nx-text3)', marginBottom: 4 }}>BILLED TO</div>
                  <div style={{ fontWeight: 600, fontSize: 15 }}>{selected.customerName}</div>
                  {selected.customer?.phone && <div style={{ fontSize: 12, color: 'var(--nx-text2)' }}>{selected.customer.phone}</div>}
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 11, color: 'var(--nx-text3)', marginBottom: 4 }}>DUE DATE</div>
                  <div style={{ fontWeight: 600 }}>{selected.dueDate ? new Date(selected.dueDate).toLocaleDateString() : 'On receipt'}</div>
                </div>
              </div>

              <div style={{ overflowX: 'auto' }}>
              <table className="data-table">
                <thead>
                  <tr><th>Description</th><th style={{ textAlign: 'right' }}>Qty</th><th style={{ textAlign: 'right' }}>Unit Price</th><th style={{ textAlign: 'right' }}>Total</th></tr>
                </thead>
                <tbody>
                  {selected.items.map((item, i) => (
                    <tr key={i}>
                      <td>{item.description}</td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--nx-mono)' }}>{item.quantity}</td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--nx-mono)' }}>{fmt(item.unitPrice)}</td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--nx-mono)' }}>{fmt(item.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1rem' }}>
                <div style={{ width: 260 }}>
                  {[
                    ['Subtotal', fmt(selected.subtotal)],
                    ...(selected.taxAmount > 0 ? [[`Tax (${selected.taxRate}%)`, fmt(selected.taxAmount)]] : []),
                    ...(selected.discount > 0 ? [['Discount', `- ${fmt(selected.discount)}`]] : []),
                  ].map(([label, value]) => (
                    <div key={label} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', fontSize: 13, color: 'var(--nx-text2)', borderBottom: '1px solid var(--nx-border)' }}>
                      <span>{label}</span><span style={{ fontFamily: 'var(--nx-mono)' }}>{value}</span>
                    </div>
                  ))}
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', fontSize: 16, fontWeight: 700, color: 'var(--nx-blue)' }}>
                    <span>Total</span><span style={{ fontFamily: 'var(--nx-mono)' }}>{fmt(selected.total)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', fontSize: 13 }}>
                    <span style={{ color: 'var(--nx-text2)' }}>Paid</span>
                    <span style={{ fontFamily: 'var(--nx-mono)', color: 'var(--nx-green)' }}>{fmt(selected.amountPaid)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', fontSize: 14, fontWeight: 700 }}>
                    <span>Balance Due</span>
                    <span style={{ fontFamily: 'var(--nx-mono)', color: selected.total - selected.amountPaid > 0 ? 'var(--nx-red)' : 'var(--nx-green)' }}>
                      {fmt(selected.total - selected.amountPaid)}
                    </span>
                  </div>
                </div>
              </div>

              {selected.notes && (
                <div style={{ marginTop: '1rem', padding: '10px', background: 'var(--nx-surface2)', borderRadius: 'var(--radius-md)', fontSize: 12, color: 'var(--nx-text2)', whiteSpace: 'pre-line' }}>
                  {selected.notes}
                </div>
              )}
            </div>
          </div>

          <div>
            {selected.status !== 'paid' && selected.status !== 'cancelled' && (
              <div className="card" style={{ marginBottom: '1rem' }}>
                <div className="card-header"><h3>Record Payment</h3></div>
                <div className="card-body">
                  <div style={{ fontSize: 13, color: 'var(--nx-amber)', fontWeight: 600, marginBottom: '1rem' }}>
                    Balance due: {fmt(selected.total - selected.amountPaid)}
                  </div>
                  <div className="form-group">
                    <label className="form-label">Amount Received (TZS)</label>
                    <input type="number" placeholder="0" value={paymentForm.amount} onChange={e => setPaymentForm(f => ({ ...f, amount: e.target.value }))} />
                  </div>
                  <div className="form-row">
                    <div className="form-group">
                      <label className="form-label">Payment Method</label>
                      <select value={paymentForm.method} onChange={e => setPaymentForm(f => ({ ...f, method: e.target.value }))}>
                        {['cash', 'bank transfer', 'mobile money', 'cheque', 'card'].map(m => <option key={m}>{m}</option>)}
                      </select>
                    </div>
                    <div className="form-group">
                      <label className="form-label">Reference / Receipt No.</label>
                      <input type="text" placeholder="Optional" value={paymentForm.reference} onChange={e => setPaymentForm(f => ({ ...f, reference: e.target.value }))} />
                    </div>
                  </div>
                  {paymentError && (
                    <div style={{ padding: '8px 10px', background: 'var(--nx-red-dim)', border: '1px solid var(--nx-red)', borderRadius: 'var(--radius-md)', color: 'var(--nx-red)', fontSize: 12, marginBottom: '0.75rem' }}>
                      {paymentError}
                    </div>
                  )}
                  <button className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', padding: 10 }} onClick={recordPayment} disabled={recordingPayment}>
                    {recordingPayment ? 'Recording...' : '✓ Record Payment'}
                  </button>
                </div>
              </div>
            )}

            {selected.payments.length > 0 && (
              <div className="card">
                <div className="card-header"><h3>Payment History</h3></div>
                <div>
                  {selected.payments.map(p => (
                    <div key={p.id} style={{ padding: '10px 1.125rem', borderBottom: '1px solid var(--nx-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 500, textTransform: 'capitalize' }}>{p.method}</div>
                        <div style={{ fontSize: 11, color: 'var(--nx-text3)' }}>
                          {new Date(p.date).toLocaleDateString()}
                          {p.reference && ` · Ref: ${p.reference}`}
                        </div>
                      </div>
                      <span className="amount positive">{fmt(p.amount)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}