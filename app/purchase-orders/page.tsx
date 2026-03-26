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

interface POItem {
  description: string
  inventoryItemId?: string
  quantity: number
  unitCost: number
  total: number
}

interface PurchaseOrder {
  id: string
  number: string
  supplierName: string
  status: string
  orderDate: string
  expectedDate?: string
  total: number
  amountPaid: number
  subtotal: number
  notes?: string
  items: POItem[]
  supplier?: { id: string; name: string; phone?: string }
}

interface Supplier { id: string; name: string; phone?: string; paymentTerms: string }
interface InventoryItem { id: string; name: string; costPrice: number; quantity: number; unit: string; category: string }

const STATUS_STYLE: Record<string, { color: string; bg: string }> = {
  draft:     { color: 'var(--nx-text2)',  bg: 'var(--nx-surface2)' },
  sent:      { color: 'var(--nx-blue)',   bg: 'var(--nx-blue-dim)' },
  partial:   { color: 'var(--nx-amber)',  bg: 'var(--nx-amber-dim)' },
  received:  { color: 'var(--nx-green)',  bg: 'var(--nx-green-dim)' },
  cancelled: { color: 'var(--nx-text3)', bg: 'var(--nx-surface2)' },
}

export default function PurchaseOrdersPage() {
  const [orders, setOrders] = useState<PurchaseOrder[]>([])
  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [inventory, setInventory] = useState<InventoryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'list' | 'create' | 'view'>('list')
  const [selected, setSelected] = useState<PurchaseOrder | null>(null)
  const [saving, setSaving] = useState(false)
  const [statusFilter, setStatusFilter] = useState('all')

  const [form, setForm] = useState({ supplierId: '', supplierName: '', expectedDate: '', notes: '' })
  const [lineItems, setLineItems] = useState<POItem[]>([{ description: '', quantity: 1, unitCost: 0, total: 0 }])

  const load = async () => {
    try {
      const ordersData = await fetch('/api/purchase-orders').then(r => r.json()).catch(() => ({ orders: [] }))
      setOrders(ordersData.orders || [])
    } catch {}
    try {
      const suppliersData = await fetch('/api/suppliers').then(r => r.json()).catch(() => ({ suppliers: [] }))
      setSuppliers(suppliersData.suppliers || [])
    } catch {}
    try {
      const inventoryData = await fetch('/api/inventory').then(r => r.json()).catch(() => ({ items: [] }))
      setInventory(inventoryData.items || [])
    } catch {}
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const updateLineItem = (idx: number, field: string, value: string | number) => {
    setLineItems(prev => {
      const updated = [...prev]
      updated[idx] = { ...updated[idx], [field]: value }
      if (field === 'quantity' || field === 'unitCost') {
        updated[idx].total = Number(updated[idx].quantity) * Number(updated[idx].unitCost)
      }
      if (field === 'inventoryItemId') {
        const item = inventory.find(i => i.id === value)
        if (item) {
          updated[idx].description = item.name
          updated[idx].unitCost = item.costPrice
          updated[idx].total = updated[idx].quantity * item.costPrice
          updated[idx].inventoryItemId = item.id
        }
      }
      return updated
    })
  }

  const subtotal = lineItems.reduce((s, i) => s + i.total, 0)

  const createOrder = async () => {
    if (!form.supplierName || lineItems.every(i => !i.description)) return
    setSaving(true)
    const res = await fetch('/api/purchase-orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        supplierId: form.supplierId || undefined,
        supplierName: form.supplierName,
        expectedDate: form.expectedDate || undefined,
        notes: form.notes,
        items: lineItems.filter(i => i.description),
      })
    })
    if (res.ok) {
      const data = await res.json()
      load()
      setSelected(data.order)
      setActiveTab('view')
      setLineItems([{ description: '', quantity: 1, unitCost: 0, total: 0 }])
      setForm({ supplierId: '', supplierName: '', expectedDate: '', notes: '' })
    }
    setSaving(false)
  }

  const updateStatus = async (id: string, status: string) => {
    await fetch(`/api/purchase-orders/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status })
    })
    load()
    if (selected?.id === id) setSelected(prev => prev ? { ...prev, status } : null)
  }

  const receiveStock = async (order: PurchaseOrder) => {
    await fetch(`/api/purchase-orders/${order.id}/receive`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: order.items })
    })
    load()
    if (selected?.id === order.id) setSelected(prev => prev ? { ...prev, status: 'received' } : null)
  }

  const totalOrdered = orders.reduce((s, o) => s + o.total, 0)
  const totalPaid = orders.reduce((s, o) => s + o.amountPaid, 0)
  const pendingCount = orders.filter(o => o.status === 'sent' || o.status === 'partial').length
  const filtered = statusFilter === 'all' ? orders : orders.filter(o => o.status === statusFilter)

  if (loading) return <Loading />

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Purchase Orders</div>
          <div className="page-sub">Order stock from suppliers and track deliveries</div>
        </div>
        <button className="btn btn-primary" onClick={() => setActiveTab('create')}>+ New Purchase Order</button>
      </div>

      <div className="metric-grid">
        {[
          { label: 'Total Orders', value: orders.length.toString(), color: 'blue', sub: `${pendingCount} pending` },
          { label: 'Total Ordered', value: 'TZS ' + fmtShort(totalOrdered), color: 'amber', sub: 'All purchase orders' },
          { label: 'Amount Paid', value: 'TZS ' + fmtShort(totalPaid), color: 'green', sub: 'Paid to suppliers' },
          { label: 'Outstanding', value: 'TZS ' + fmtShort(totalOrdered - totalPaid), color: 'red', sub: 'Owed to suppliers' },
        ].map(m => (
          <div key={m.label} className={`metric-card ${m.color}`}>
            <div className="metric-label">{m.label}</div>
            <div className={`metric-value ${m.color}`}>{m.value}</div>
            <div className="metric-sub">{m.sub}</div>
          </div>
        ))}
      </div>

      <div className="tab-bar">
        {[['list', 'All Orders'], ['create', 'Create Order'], ...(selected ? [['view', selected.number]] : [])].map(([k, v]) => (
          <div key={k} className={`tab ${activeTab === k ? 'active' : ''}`} onClick={() => setActiveTab(k as 'list' | 'create' | 'view')}>{v}</div>
        ))}
      </div>

      {activeTab === 'list' && (
        <div className="card">
          <div className="card-header">
            <h3>Purchase Order List</h3>
            <div style={{ display: 'flex', gap: 6 }}>
              {['all', 'draft', 'sent', 'partial', 'received', 'cancelled'].map(s => (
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
          <table className="data-table">
            <thead>
              <tr><th>PO #</th><th>Supplier</th><th>Order Date</th><th>Expected</th><th style={{ textAlign: 'right' }}>Total</th><th>Status</th><th></th></tr>
            </thead>
            <tbody>
              {filtered.map(o => {
                const ss = STATUS_STYLE[o.status] || STATUS_STYLE.draft
                return (
                  <tr key={o.id}>
                    <td style={{ fontFamily: 'var(--nx-mono)', fontSize: 12, fontWeight: 600 }}>{o.number}</td>
                    <td style={{ fontSize: 13 }}>{o.supplierName}</td>
                    <td style={{ fontSize: 12, color: 'var(--nx-text2)' }}>{new Date(o.orderDate).toLocaleDateString()}</td>
                    <td style={{ fontSize: 12, color: 'var(--nx-text2)' }}>{o.expectedDate ? new Date(o.expectedDate).toLocaleDateString() : '—'}</td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--nx-mono)', fontSize: 12, color: 'var(--nx-amber)', fontWeight: 600 }}>{fmt(o.total)}</td>
                    <td><span style={{ fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 20, textTransform: 'uppercase', background: ss.bg, color: ss.color }}>{o.status}</span></td>
                    <td><button className="btn btn-sm" onClick={() => { setSelected(o); setActiveTab('view') }}>View</button></td>
                  </tr>
                )
              })}
              {filtered.length === 0 && (
                <tr><td colSpan={7} style={{ textAlign: 'center', color: 'var(--nx-text3)', padding: '2rem' }}>No purchase orders yet</td></tr>
              )}
            </tbody>
          </table>
          </div>
        </div>
      )}

      {activeTab === 'create' && (
        <div className="card">
          <div className="card-header"><h3>New Purchase Order</h3></div>
          <div className="card-body">
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Supplier</label>
                <select value={form.supplierId} onChange={e => {
                  const s = suppliers.find(s => s.id === e.target.value)
                  setForm(f => ({ ...f, supplierId: e.target.value, supplierName: s?.name || '' }))
                }}>
                  <option value="">Select supplier...</option>
                  {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Or type supplier name</label>
                <input type="text" placeholder="New supplier name" value={form.supplierName} onChange={e => setForm(f => ({ ...f, supplierName: e.target.value, supplierId: '' }))} />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Expected Delivery Date</label>
                <input type="date" value={form.expectedDate} onChange={e => setForm(f => ({ ...f, expectedDate: e.target.value }))} />
              </div>
              <div className="form-group">
                <label className="form-label">Notes</label>
                <input type="text" placeholder="Any special instructions..." value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
              </div>
            </div>

            <div style={{ marginBottom: '1rem' }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--nx-text3)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.08em' }}>Items to Order</div>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ background: 'var(--nx-surface2)' }}>
                    <th style={{ padding: '6px 8px', fontSize: 10, textAlign: 'left', color: 'var(--nx-text3)', fontWeight: 700, textTransform: 'uppercase' }}>Item</th>
                    <th style={{ padding: '6px 8px', fontSize: 10, textAlign: 'right', color: 'var(--nx-text3)', fontWeight: 700, textTransform: 'uppercase', width: 80 }}>Qty</th>
                    <th style={{ padding: '6px 8px', fontSize: 10, textAlign: 'right', color: 'var(--nx-text3)', fontWeight: 700, textTransform: 'uppercase', width: 140 }}>Unit Cost</th>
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
                          {inventory.map(i => <option key={i.id} value={i.id}>{i.name} — Cost: TZS {i.costPrice.toLocaleString()} (Stock: {i.quantity})</option>)}
                        </select>
                        <input type="text" placeholder="Or type item description" value={item.description} onChange={e => updateLineItem(idx, 'description', e.target.value)} style={{ fontSize: 12 }} />
                      </td>
                      <td style={{ padding: '4px' }}>
                        <input type="number" value={item.quantity} onChange={e => updateLineItem(idx, 'quantity', parseFloat(e.target.value) || 0)} style={{ textAlign: 'right', fontSize: 12 }} />
                      </td>
                      <td style={{ padding: '4px' }}>
                        <input type="number" value={item.unitCost} onChange={e => updateLineItem(idx, 'unitCost', parseFloat(e.target.value) || 0)} style={{ textAlign: 'right', fontSize: 12 }} />
                      </td>
                      <td style={{ padding: '4px', textAlign: 'right', fontFamily: 'var(--nx-mono)', fontSize: 12, color: 'var(--nx-amber)' }}>{fmt(item.total)}</td>
                      <td>
                        <button onClick={() => setLineItems(prev => prev.filter((_, i) => i !== idx))} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--nx-text3)', fontSize: 16 }}>×</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <button className="btn btn-sm" style={{ marginTop: 8 }} onClick={() => setLineItems(prev => [...prev, { description: '', quantity: 1, unitCost: 0, total: 0 }])}>+ Add Item</button>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '1rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', width: 240, padding: '8px 0', fontSize: 16, fontWeight: 700 }}>
                <span>Total</span>
                <span style={{ fontFamily: 'var(--nx-mono)', color: 'var(--nx-amber)' }}>{fmt(subtotal)}</span>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn btn-primary" style={{ flex: 1, justifyContent: 'center', padding: 10 }} onClick={createOrder} disabled={saving}>
                {saving ? 'Creating...' : 'Create Purchase Order'}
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
                <div style={{ fontSize: 11, color: 'var(--nx-text3)', marginTop: 2 }}>{new Date(selected.orderDate).toLocaleDateString()}</div>
              </div>
              <span style={{ fontSize: 10, fontWeight: 700, padding: '3px 10px', borderRadius: 20, textTransform: 'uppercase', background: STATUS_STYLE[selected.status]?.bg, color: STATUS_STYLE[selected.status]?.color }}>
                {selected.status}
              </span>
            </div>
            <div className="card-body">
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1.5rem' }}>
                <div>
                  <div style={{ fontSize: 11, color: 'var(--nx-text3)', marginBottom: 4 }}>SUPPLIER</div>
                  <div style={{ fontWeight: 600, fontSize: 15 }}>{selected.supplierName}</div>
                  {selected.supplier?.phone && <div style={{ fontSize: 12, color: 'var(--nx-text2)' }}>{selected.supplier.phone}</div>}
                </div>
                {selected.expectedDate && (
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: 11, color: 'var(--nx-text3)', marginBottom: 4 }}>EXPECTED DATE</div>
                    <div style={{ fontWeight: 600 }}>{new Date(selected.expectedDate).toLocaleDateString()}</div>
                  </div>
                )}
              </div>

              <div style={{ overflowX: 'auto' }}>
              <table className="data-table">
                <thead>
                  <tr><th>Item</th><th style={{ textAlign: 'right' }}>Qty</th><th style={{ textAlign: 'right' }}>Unit Cost</th><th style={{ textAlign: 'right' }}>Total</th></tr>
                </thead>
                <tbody>
                  {selected.items.map((item, i) => (
                    <tr key={i}>
                      <td>{item.description}</td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--nx-mono)' }}>{item.quantity}</td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--nx-mono)' }}>{fmt(item.unitCost)}</td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--nx-mono)', color: 'var(--nx-amber)' }}>{fmt(item.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1rem' }}>
                <div style={{ fontFamily: 'var(--nx-mono)', fontSize: 18, fontWeight: 700, color: 'var(--nx-amber)' }}>
                  Total: {fmt(selected.total)}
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
                    Mark as Sent to Supplier
                  </button>
                )}
                {(selected.status === 'sent' || selected.status === 'partial') && (
                  <button className="btn" style={{ justifyContent: 'center', padding: 10, color: 'var(--nx-green)', borderColor: 'var(--nx-green)' }} onClick={() => receiveStock(selected)}>
                    ✓ Mark Stock as Received
                  </button>
                )}
                {selected.status !== 'cancelled' && selected.status !== 'received' && (
                  <button className="btn" style={{ justifyContent: 'center', padding: 10, color: 'var(--nx-red)', borderColor: 'var(--nx-red)' }} onClick={() => updateStatus(selected.id, 'cancelled')}>
                    Cancel Order
                  </button>
                )}
                <button className="btn" style={{ justifyContent: 'center', padding: 10 }} onClick={() => window.print()}>🖨 Print Order</button>
              </div>

              {selected.status === 'received' && (
                <div style={{ marginTop: '1rem', padding: '12px', background: 'var(--nx-green-dim)', borderRadius: 'var(--radius-md)', fontSize: 13, color: 'var(--nx-green)', fontWeight: 600 }}>
                  ✓ Stock received and added to inventory
                </div>
              )}

              <div style={{ marginTop: '1.25rem', borderTop: '1px solid var(--nx-border)', paddingTop: '1rem' }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--nx-text3)', textTransform: 'uppercase', marginBottom: 10 }}>Order Summary</div>
                {[
                  ['PO Number', selected.number],
                  ['Supplier', selected.supplierName],
                  ['Order Date', new Date(selected.orderDate).toLocaleDateString()],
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