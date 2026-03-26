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

interface QuoteItem {
  description: string
  inventoryItemId?: string
  quantity: number
  unitPrice: number
  total: number
}

interface Quotation {
  id: string
  number: string
  customerName: string
  status: string
  issueDate: string
  validUntil?: string
  total: number
  subtotal: number
  taxRate: number
  taxAmount: number
  discount: number
  notes?: string
  convertedToInvoiceId?: string
  items: QuoteItem[]
  customer?: { id: string; name: string; phone?: string }
}

interface Customer { id: string; name: string; phone?: string }
interface InventoryItem { id: string; name: string; sellPrice: number; quantity: number; unit: string }

const STATUS_STYLE: Record<string, { color: string; bg: string }> = {
  draft:     { color: 'var(--nx-text2)',  bg: 'var(--nx-surface2)' },
  sent:      { color: 'var(--nx-blue)',   bg: 'var(--nx-blue-dim)' },
  accepted:  { color: 'var(--nx-green)',  bg: 'var(--nx-green-dim)' },
  rejected:  { color: 'var(--nx-red)',    bg: 'var(--nx-red-dim)' },
  expired:   { color: 'var(--nx-text3)', bg: 'var(--nx-surface2)' },
  converted: { color: 'var(--nx-green)',  bg: 'var(--nx-green-dim)' },
}

export default function QuotationsPage() {
  const [quotations, setQuotations] = useState<Quotation[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])
  const [inventory, setInventory] = useState<InventoryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'list' | 'create' | 'view'>('list')
  const [selected, setSelected] = useState<Quotation | null>(null)
  const [saving, setSaving] = useState(false)
  const [converting, setConverting] = useState(false)

  const [form, setForm] = useState({
    customerId: '', customerName: '',
    validUntil: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
    taxRate: '0', discount: '0', notes: ''
  })
  const [lineItems, setLineItems] = useState<QuoteItem[]>([{ description: '', quantity: 1, unitPrice: 0, total: 0 }])

  const load = async () => {
    try {
      const quotData = await fetch('/api/quotations').then(r => r.json()).catch(() => ({ quotations: [] }))
      setQuotations(quotData.quotations || [])
    } catch {}
    try {
      const custData = await fetch('/api/customers').then(r => r.json()).catch(() => ({ customers: [] }))
      setCustomers(custData.customers || [])
    } catch {}
    try {
      const invData = await fetch('/api/inventory').then(r => r.json()).catch(() => ({ items: [] }))
      setInventory(invData.items || [])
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

  const createQuotation = async () => {
    if (!form.customerName || lineItems.every(i => !i.description)) return
    setSaving(true)
    const res = await fetch('/api/quotations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerId: form.customerId || undefined,
        customerName: form.customerName,
        validUntil: form.validUntil,
        taxRate: parseFloat(form.taxRate),
        discount: parseFloat(form.discount),
        notes: form.notes,
        items: lineItems.filter(i => i.description),
      })
    })
    if (res.ok) {
      const data = await res.json()
      load()
      setSelected(data.quotation)
      setActiveTab('view')
      setLineItems([{ description: '', quantity: 1, unitPrice: 0, total: 0 }])
      setForm({ customerId: '', customerName: '', validUntil: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0], taxRate: '0', discount: '0', notes: '' })
    }
    setSaving(false)
  }

  const convertToInvoice = async (quotation: Quotation) => {
    setConverting(true)
    const res = await fetch(`/api/quotations/${quotation.id}/convert`, { method: 'POST', headers: { 'Content-Type': 'application/json' } })
    if (res.ok) { load(); alert('Quotation converted to invoice successfully!') }
    setConverting(false)
  }

  const updateStatus = async (id: string, status: string) => {
    await fetch(`/api/quotations/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }) })
    load()
    if (selected?.id === id) setSelected(prev => prev ? { ...prev, status } : null)
  }

  const shareWhatsApp = (q: Quotation) => {
    const items = q.items.map(i => `• ${i.description}: ${fmt(i.total)}`).join('\n')
    const msg = `Dear ${q.customerName},\n\nPlease find your quotation below:\n\nQuotation: ${q.number}\nValid Until: ${q.validUntil ? new Date(q.validUntil).toLocaleDateString() : 'N/A'}\n\nItems:\n${items}\n\nTotal: ${fmt(q.total)}\n\nThank you for your interest!`
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank')
  }

  const totalValue = quotations.reduce((s, q) => s + q.total, 0)
  const acceptedCount = quotations.filter(q => q.status === 'accepted' || q.status === 'converted').length
  const conversionRate = quotations.length > 0 ? Math.round((acceptedCount / quotations.length) * 100) : 0

  if (loading) return <Loading />

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Quotations</div>
          <div className="page-sub">Create and send price quotes that convert to invoices</div>
        </div>
        <button className="btn btn-primary" onClick={() => setActiveTab('create')}>+ New Quotation</button>
      </div>

      <div className="metric-grid">
        {[
          { label: 'Total Quotes', value: quotations.length.toString(), color: 'blue', sub: `${acceptedCount} accepted` },
          { label: 'Total Value', value: 'TZS ' + fmtShort(totalValue), color: 'green', sub: 'All quotations' },
          { label: 'Conversion Rate', value: conversionRate + '%', color: conversionRate >= 50 ? 'green' : 'amber', sub: 'Quotes to invoices' },
          { label: 'Pending', value: quotations.filter(q => q.status === 'sent').length.toString(), color: 'amber', sub: 'Awaiting response' },
        ].map(m => (
          <div key={m.label} className={`metric-card ${m.color}`}>
            <div className="metric-label">{m.label}</div>
            <div className={`metric-value ${m.color}`}>{m.value}</div>
            <div className="metric-sub">{m.sub}</div>
          </div>
        ))}
      </div>

      <div className="tab-bar">
        {[['list', 'All Quotations'], ['create', 'Create Quotation'], ...(selected ? [['view', selected.number]] : [])].map(([k, v]) => (
          <div key={k} className={`tab ${activeTab === k ? 'active' : ''}`} onClick={() => setActiveTab(k as 'list' | 'create' | 'view')}>{v}</div>
        ))}
      </div>

      {activeTab === 'list' && (
        <div className="card">
          <div className="card-header"><h3>Quotation List</h3></div>
          <div style={{ overflowX: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr><th>Quote #</th><th>Customer</th><th>Date</th><th>Valid Until</th><th style={{ textAlign: 'right' }}>Total</th><th>Status</th><th></th></tr>
            </thead>
            <tbody>
              {quotations.map(q => {
                const ss = STATUS_STYLE[q.status] || STATUS_STYLE.draft
                const isExpired = q.validUntil && new Date(q.validUntil) < new Date() && q.status === 'sent'
                return (
                  <tr key={q.id}>
                    <td style={{ fontFamily: 'var(--nx-mono)', fontSize: 12, fontWeight: 600 }}>{q.number}</td>
                    <td style={{ fontSize: 13 }}>{q.customerName}</td>
                    <td style={{ fontSize: 12, color: 'var(--nx-text2)' }}>{new Date(q.issueDate).toLocaleDateString()}</td>
                    <td style={{ fontSize: 12, color: isExpired ? 'var(--nx-red)' : 'var(--nx-text2)' }}>
                      {q.validUntil ? new Date(q.validUntil).toLocaleDateString() : '—'}
                      {isExpired && ' (expired)'}
                    </td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--nx-mono)', fontSize: 12, color: 'var(--nx-green)', fontWeight: 600 }}>{fmt(q.total)}</td>
                    <td><span style={{ fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 20, textTransform: 'uppercase', background: ss.bg, color: ss.color }}>{q.status}</span></td>
                    <td>
                      <div style={{ display: 'flex', gap: 4 }}>
                        <button className="btn btn-sm" onClick={() => { setSelected(q); setActiveTab('view') }}>View</button>
                        <button className="btn btn-sm" onClick={() => shareWhatsApp(q)} style={{ color: '#25D366', borderColor: '#25D366' }} title="Share via WhatsApp">W</button>
                      </div>
                    </td>
                  </tr>
                )
              })}
              {quotations.length === 0 && (
                <tr><td colSpan={7} style={{ textAlign: 'center', color: 'var(--nx-text3)', padding: '2rem' }}>No quotations yet</td></tr>
              )}
            </tbody>
          </table>
          </div>
        </div>
      )}

      {activeTab === 'create' && (
        <div className="card">
          <div className="card-header"><h3>New Quotation</h3></div>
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
                <label className="form-label">Or type customer name</label>
                <input type="text" placeholder="Customer name" value={form.customerName} onChange={e => setForm(f => ({ ...f, customerName: e.target.value, customerId: '' }))} />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Valid Until</label>
                <input type="date" value={form.validUntil} onChange={e => setForm(f => ({ ...f, validUntil: e.target.value }))} />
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
                          {inventory.map(i => <option key={i.id} value={i.id}>{i.name} — TZS {i.sellPrice.toLocaleString()}</option>)}
                        </select>
                        <input type="text" placeholder="Or type description" value={item.description} onChange={e => updateLineItem(idx, 'description', e.target.value)} style={{ fontSize: 12 }} />
                      </td>
                      <td style={{ padding: '4px' }}>
                        <input type="number" value={item.quantity} onChange={e => updateLineItem(idx, 'quantity', parseFloat(e.target.value) || 0)} style={{ textAlign: 'right', fontSize: 12 }} />
                      </td>
                      <td style={{ padding: '4px' }}>
                        <input type="number" value={item.unitPrice} onChange={e => updateLineItem(idx, 'unitPrice', parseFloat(e.target.value) || 0)} style={{ textAlign: 'right', fontSize: 12 }} />
                      </td>
                      <td style={{ padding: '4px', textAlign: 'right', fontFamily: 'var(--nx-mono)', fontSize: 12, color: 'var(--nx-green)' }}>{fmt(item.total)}</td>
                      <td>
                        <button onClick={() => setLineItems(prev => prev.filter((_, i) => i !== idx))} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--nx-text3)', fontSize: 16 }}>×</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <button className="btn btn-sm" style={{ marginTop: 8 }} onClick={() => setLineItems(prev => [...prev, { description: '', quantity: 1, unitPrice: 0, total: 0 }])}>+ Add Line</button>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '1rem' }}>
              <div style={{ width: 280 }}>
                {[['Subtotal', fmt(subtotal)], [`Tax (${form.taxRate}%)`, fmt(taxAmount)], ['Discount', `- ${fmt(parseFloat(form.discount || '0'))}`]].map(([label, value]) => (
                  <div key={label} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', fontSize: 13, color: 'var(--nx-text2)', borderBottom: '1px solid var(--nx-border)' }}>
                    <span>{label}</span><span style={{ fontFamily: 'var(--nx-mono)' }}>{value}</span>
                  </div>
                ))}
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', fontSize: 16, fontWeight: 700 }}>
                  <span>Total</span><span style={{ fontFamily: 'var(--nx-mono)', color: 'var(--nx-green)' }}>{fmt(total)}</span>
                </div>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Notes</label>
              <textarea rows={2} value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} placeholder="Terms, conditions, notes..." />
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn btn-primary" style={{ flex: 1, justifyContent: 'center', padding: 10 }} onClick={createQuotation} disabled={saving}>
                {saving ? 'Creating...' : 'Create Quotation'}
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
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <span style={{ fontSize: 10, fontWeight: 700, padding: '3px 10px', borderRadius: 20, textTransform: 'uppercase', background: STATUS_STYLE[selected.status]?.bg, color: STATUS_STYLE[selected.status]?.color }}>
                  {selected.status}
                </span>
                <button className="btn btn-sm" onClick={() => shareWhatsApp(selected)} style={{ color: '#25D366', borderColor: '#25D366' }}>WhatsApp</button>
                <button className="btn btn-sm" onClick={() => window.print()}>🖨 Print</button>
              </div>
            </div>
            <div className="card-body">
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1.5rem' }}>
                <div>
                  <div style={{ fontSize: 11, color: 'var(--nx-text3)', marginBottom: 4 }}>PREPARED FOR</div>
                  <div style={{ fontWeight: 600, fontSize: 15 }}>{selected.customerName}</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 11, color: 'var(--nx-text3)', marginBottom: 4 }}>VALID UNTIL</div>
                  <div style={{ fontWeight: 600 }}>{selected.validUntil ? new Date(selected.validUntil).toLocaleDateString() : 'N/A'}</div>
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
                      <td style={{ textAlign: 'right', fontFamily: 'var(--nx-mono)', color: 'var(--nx-green)' }}>{fmt(item.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1rem' }}>
                <div style={{ width: 260 }}>
                  {[['Subtotal', fmt(selected.subtotal)], ...(selected.taxAmount > 0 ? [[`Tax (${selected.taxRate}%)`, fmt(selected.taxAmount)]] : []), ...(selected.discount > 0 ? [['Discount', `- ${fmt(selected.discount)}`]] : [])].map(([label, value]) => (
                    <div key={label} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', fontSize: 13, color: 'var(--nx-text2)', borderBottom: '1px solid var(--nx-border)' }}>
                      <span>{label}</span><span style={{ fontFamily: 'var(--nx-mono)' }}>{value}</span>
                    </div>
                  ))}
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', fontSize: 16, fontWeight: 700, color: 'var(--nx-green)' }}>
                    <span>Total</span><span style={{ fontFamily: 'var(--nx-mono)' }}>{fmt(selected.total)}</span>
                  </div>
                </div>
              </div>

              {selected.notes && (
                <div style={{ marginTop: '1rem', padding: '10px', background: 'var(--nx-surface2)', borderRadius: 'var(--radius-md)', fontSize: 12, color: 'var(--nx-text2)' }}>
                  {selected.notes}
                </div>
              )}
            </div>
          </div>

          <div className="card">
            <div className="card-header"><h3>Actions</h3></div>
            <div className="card-body">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {selected.status === 'draft' && (
                  <button className="btn btn-primary" style={{ justifyContent: 'center', padding: 10 }} onClick={() => updateStatus(selected.id, 'sent')}>
                    Mark as Sent to Customer
                  </button>
                )}
                {selected.status === 'sent' && (
                  <>
                    <button className="btn" style={{ justifyContent: 'center', padding: 10, color: 'var(--nx-green)', borderColor: 'var(--nx-green)' }} onClick={() => updateStatus(selected.id, 'accepted')}>
                      ✓ Mark as Accepted
                    </button>
                    <button className="btn" style={{ justifyContent: 'center', padding: 10, color: 'var(--nx-red)', borderColor: 'var(--nx-red)' }} onClick={() => updateStatus(selected.id, 'rejected')}>
                      ✕ Mark as Rejected
                    </button>
                  </>
                )}
                {selected.status === 'accepted' && !selected.convertedToInvoiceId && (
                  <button className="btn btn-ai" style={{ justifyContent: 'center', padding: 10 }} onClick={() => convertToInvoice(selected)} disabled={converting}>
                    {converting ? 'Converting...' : '→ Convert to Invoice'}
                  </button>
                )}
                {selected.convertedToInvoiceId && (
                  <div style={{ padding: '10px', background: 'var(--nx-green-dim)', borderRadius: 'var(--radius-md)', fontSize: 13, color: 'var(--nx-green)', fontWeight: 600 }}>
                    ✓ Converted to Invoice
                  </div>
                )}
              </div>

              <div style={{ marginTop: '1.25rem', borderTop: '1px solid var(--nx-border)', paddingTop: '1rem' }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--nx-text3)', textTransform: 'uppercase', marginBottom: 10 }}>Quote Summary</div>
                {[
                  ['Quote Number', selected.number],
                  ['Customer', selected.customerName],
                  ['Issue Date', new Date(selected.issueDate).toLocaleDateString()],
                  ['Valid Until', selected.validUntil ? new Date(selected.validUntil).toLocaleDateString() : 'N/A'],
                  ['Items', selected.items.length.toString()],
                  ['Total Value', fmt(selected.total)],
                  ['Status', selected.status],
                ].map(([label, value]) => (
                  <div key={label} style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 0', fontSize: 12, borderBottom: '1px solid var(--nx-border)' }}>
                    <span style={{ color: 'var(--nx-text2)' }}>{label}</span>
                    <span style={{ fontWeight: 500, textTransform: 'capitalize' }}>{value}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}