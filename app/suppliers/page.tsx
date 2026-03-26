'use client'
import { useEffect, useState } from 'react'
import Loading from '@/components/Loading'

const fmt = (n: number) => 'TZS ' + Math.round(n).toLocaleString()
const fmtShort = (n: number) => {
  if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M'
  if (n >= 1000) return (n / 1000).toFixed(0) + 'K'
  return Math.round(n).toString()
}

interface PurchaseOrder {
  id: string
  total: number
  amountPaid: number
  status: string
  orderDate: string
}

interface Supplier {
  id: string
  name: string
  phone?: string
  email?: string
  address?: string
  paymentTerms: string
  currentBalance: number
  notes?: string
  createdAt: string
  purchaseOrders: PurchaseOrder[]
}

const PAYMENT_TERMS = ['cash', 'net7', 'net14', 'net30', 'net60']

export default function SuppliersPage() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'list' | 'add' | 'detail'>('list')
  const [selected, setSelected] = useState<Supplier | null>(null)
  const [search, setSearch] = useState('')
  const [form, setForm] = useState({ name: '', phone: '', email: '', address: '', paymentTerms: 'cash', notes: '' })
  const [saving, setSaving] = useState(false)

  const load = () => {
    fetch('/api/suppliers')
      .then(r => r.json())
      .catch(() => ({ suppliers: [] }))
      .then(d => { setSuppliers(d.suppliers || []); setLoading(false) })
  }

  useEffect(() => { load() }, [])

  const save = async () => {
    if (!form.name) return
    setSaving(true)
    const res = await fetch('/api/suppliers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form)
    })
    if (res.ok) {
      load()
      setForm({ name: '', phone: '', email: '', address: '', paymentTerms: 'cash', notes: '' })
      setActiveTab('list')
    }
    setSaving(false)
  }

  const filtered = suppliers.filter(s =>
    s.name.toLowerCase().includes(search.toLowerCase()) ||
    (s.phone || '').includes(search)
  )

  const totalSpend = suppliers.reduce((s, sup) => s + sup.purchaseOrders.reduce((si, o) => si + o.total, 0), 0)
  const totalOwed = suppliers.reduce((s, sup) => s + sup.purchaseOrders.filter(o => o.status !== 'cancelled').reduce((si, o) => si + (o.total - o.amountPaid), 0), 0)

  if (loading) return <Loading />

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Suppliers</div>
          <div className="page-sub">Manage your suppliers and purchase orders</div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn" onClick={() => setActiveTab('add')}>+ Add Supplier</button>
          <a href="/purchase-orders" className="btn btn-primary">New Purchase Order</a>
        </div>
      </div>

      <div className="metric-grid">
        {[
          { label: 'Total Suppliers', value: suppliers.length.toString(), color: 'blue', sub: 'Active suppliers' },
          { label: 'Total Spend', value: 'TZS ' + fmtShort(totalSpend), color: 'amber', sub: 'All purchase orders' },
          { label: 'Amount Owed', value: 'TZS ' + fmtShort(totalOwed), color: 'red', sub: 'Unpaid orders' },
          { label: 'On Credit', value: suppliers.filter(s => s.paymentTerms !== 'cash').length.toString(), color: 'amber', sub: 'Credit terms' },
        ].map(m => (
          <div key={m.label} className={`metric-card ${m.color}`}>
            <div className="metric-label">{m.label}</div>
            <div className={`metric-value ${m.color}`}>{m.value}</div>
            <div className="metric-sub">{m.sub}</div>
          </div>
        ))}
      </div>

      <div className="tab-bar">
        {[['list', 'All Suppliers'], ['add', 'Add Supplier'], ...(selected ? [['detail', selected.name]] : [])].map(([k, v]) => (
          <div key={k} className={`tab ${activeTab === k ? 'active' : ''}`} onClick={() => setActiveTab(k as 'list' | 'add' | 'detail')}>{v}</div>
        ))}
      </div>

      {activeTab === 'list' && (
        <div className="card">
          <div className="card-header">
            <h3>Supplier List</h3>
            <input type="text" placeholder="Search by name or phone..." value={search} onChange={e => setSearch(e.target.value)} style={{ width: 250, padding: '5px 10px', fontSize: 12 }} />
          </div>
          <table className="data-table">
            <thead>
              <tr><th>Supplier</th><th>Contact</th><th>Payment Terms</th><th style={{ textAlign: 'right' }}>Total Orders</th><th style={{ textAlign: 'right' }}>Amount Owed</th><th></th></tr>
            </thead>
            <tbody>
              {filtered.map(s => {
                const totalOrders = s.purchaseOrders.reduce((si, o) => si + o.total, 0)
                const owed = s.purchaseOrders.filter(o => o.status !== 'cancelled').reduce((si, o) => si + (o.total - o.amountPaid), 0)
                return (
                  <tr key={s.id}>
                    <td>
                      <div style={{ fontWeight: 600, fontSize: 13 }}>{s.name}</div>
                      <div style={{ fontSize: 11, color: 'var(--nx-text3)' }}>{s.purchaseOrders.length} orders</div>
                    </td>
                    <td>
                      <div style={{ fontSize: 12 }}>{s.phone || '—'}</div>
                      <div style={{ fontSize: 11, color: 'var(--nx-text3)' }}>{s.email || ''}</div>
                    </td>
                    <td>
                      <span style={{ background: s.paymentTerms === 'cash' ? 'var(--nx-green-dim)' : 'var(--nx-amber-dim)', color: s.paymentTerms === 'cash' ? 'var(--nx-green)' : 'var(--nx-amber)', fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 20, textTransform: 'uppercase' }}>
                        {s.paymentTerms}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--nx-mono)', fontSize: 12, color: 'var(--nx-blue)' }}>{fmt(totalOrders)}</td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--nx-mono)', fontSize: 12, color: owed > 0 ? 'var(--nx-red)' : 'var(--nx-text3)' }}>{owed > 0 ? fmt(owed) : '—'}</td>
                    <td><button className="btn btn-sm" onClick={() => { setSelected(s); setActiveTab('detail') }}>View →</button></td>
                  </tr>
                )
              })}
              {filtered.length === 0 && (
                <tr><td colSpan={6} style={{ textAlign: 'center', color: 'var(--nx-text3)', padding: '2rem' }}>No suppliers yet</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'add' && (
        <div className="card" style={{ maxWidth: 580 }}>
          <div className="card-header"><h3>New Supplier</h3></div>
          <div className="card-body">
            <div className="form-group">
              <label className="form-label">Supplier Name *</label>
              <input type="text" placeholder="e.g. Tech Distributors Ltd" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Phone</label>
                <input type="text" value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} />
              </div>
              <div className="form-group">
                <label className="form-label">Email</label>
                <input type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Payment Terms</label>
                <select value={form.paymentTerms} onChange={e => setForm(f => ({ ...f, paymentTerms: e.target.value }))}>
                  {PAYMENT_TERMS.map(t => <option key={t} value={t}>{t === 'cash' ? 'Cash on delivery' : t.toUpperCase()}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Address</label>
                <input type="text" value={form.address} onChange={e => setForm(f => ({ ...f, address: e.target.value }))} />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Notes</label>
              <textarea rows={2} value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
            </div>
            <button className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', padding: 10 }} onClick={save} disabled={saving}>
              {saving ? 'Saving...' : 'Add Supplier'}
            </button>
          </div>
        </div>
      )}

      {activeTab === 'detail' && selected && (
        <div className="two-col" style={{ alignItems: 'start' }}>
          <div className="card">
            <div className="card-header">
              <div>
                <h3>{selected.name}</h3>
                <div style={{ fontSize: 11, color: 'var(--nx-text3)', marginTop: 2 }}>Since {new Date(selected.createdAt).toLocaleDateString()}</div>
              </div>
              <span style={{ background: selected.paymentTerms === 'cash' ? 'var(--nx-green-dim)' : 'var(--nx-amber-dim)', color: selected.paymentTerms === 'cash' ? 'var(--nx-green)' : 'var(--nx-amber)', fontSize: 10, fontWeight: 700, padding: '3px 10px', borderRadius: 20, textTransform: 'uppercase' }}>
                {selected.paymentTerms}
              </span>
            </div>
            <div className="card-body">
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <tbody>
                  {[
                    ['Phone', selected.phone || '—'],
                    ['Email', selected.email || '—'],
                    ['Address', selected.address || '—'],
                    ['Total Orders', selected.purchaseOrders.length.toString()],
                    ['Total Spend', fmt(selected.purchaseOrders.reduce((s, o) => s + o.total, 0))],
                  ].map(([label, value]) => (
                    <tr key={label}>
                      <td style={{ color: 'var(--nx-text2)', padding: '6px 0', width: 120 }}>{label}</td>
                      <td style={{ fontWeight: 500 }}>{value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <div className="card-header"><h3>Purchase Order History</h3></div>
            {selected.purchaseOrders.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--nx-text3)', fontSize: 13 }}>No orders yet</div>
            ) : (
              <table className="data-table">
                <thead>
                  <tr><th>Date</th><th>Total</th><th>Paid</th><th>Status</th></tr>
                </thead>
                <tbody>
                  {selected.purchaseOrders.map(o => (
                    <tr key={o.id}>
                      <td style={{ fontSize: 12 }}>{new Date(o.orderDate).toLocaleDateString()}</td>
                      <td className="amount amber">{fmt(o.total)}</td>
                      <td className="amount positive">{fmt(o.amountPaid)}</td>
                      <td>
                        <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 20, textTransform: 'uppercase', background: o.status === 'received' ? 'var(--nx-green-dim)' : 'var(--nx-amber-dim)', color: o.status === 'received' ? 'var(--nx-green)' : 'var(--nx-amber)' }}>
                          {o.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </div>
  )
}