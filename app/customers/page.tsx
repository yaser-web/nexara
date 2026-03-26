'use client'
import { useEffect, useState } from 'react'
import Loading from '@/components/Loading'

const fmt = (n: number) => 'TZS ' + Math.round(n).toLocaleString()
const fmtShort = (n: number) => {
  if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M'
  if (n >= 1000) return (n / 1000).toFixed(0) + 'K'
  return Math.round(n).toString()
}

interface Credibility {
  score: number
  riskLevel: 'low' | 'medium' | 'high' | 'very_high'
  breakdown: Record<string, number>
  recommendation: string
  maxCreditRecommended: number
}

interface Invoice {
  id: string
  number?: string
  total: number
  amountPaid: number
  status: string
  issueDate: string
  dueDate?: string
}

interface Customer {
  id: string
  name: string
  phone?: string
  email?: string
  address?: string
  type: string
  creditLimit: number
  currentBalance: number
  totalOrders: number
  onTimePayments: number
  latePayments: number
  defaultedPayments: number
  totalRevenue: number
  notes?: string
  createdAt: string
  invoices: Invoice[]
  credibility: Credibility
}

const SCORE_COLOR = (score: number) => {
  if (score >= 75) return { color: 'var(--nx-green)', bg: 'var(--nx-green-dim)', label: 'Excellent' }
  if (score >= 55) return { color: 'var(--nx-blue)', bg: 'var(--nx-blue-dim)', label: 'Good' }
  if (score >= 35) return { color: 'var(--nx-amber)', bg: 'var(--nx-amber-dim)', label: 'Fair' }
  return { color: 'var(--nx-red)', bg: 'var(--nx-red-dim)', label: 'Poor' }
}

const RISK_COLORS: Record<string, { color: string; bg: string; label: string }> = {
  low:      { color: 'var(--nx-green)', bg: 'var(--nx-green-dim)', label: 'Low Risk' },
  medium:   { color: 'var(--nx-blue)',  bg: 'var(--nx-blue-dim)',  label: 'Medium Risk' },
  high:     { color: 'var(--nx-amber)', bg: 'var(--nx-amber-dim)', label: 'High Risk' },
  very_high:{ color: 'var(--nx-red)',   bg: 'var(--nx-red-dim)',   label: 'Very High Risk' },
}

const STATUS_COLORS: Record<string, { color: string; bg: string }> = {
  paid:    { color: 'var(--nx-green)', bg: 'var(--nx-green-dim)' },
  overdue: { color: 'var(--nx-red)',   bg: 'var(--nx-red-dim)' },
  partial: { color: 'var(--nx-amber)', bg: 'var(--nx-amber-dim)' },
  sent:    { color: 'var(--nx-blue)',  bg: 'var(--nx-blue-dim)' },
  draft:   { color: 'var(--nx-text2)', bg: 'var(--nx-surface2)' },
}

export default function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'list' | 'add' | 'detail'>('list')
  const [detailTab, setDetailTab] = useState<'overview' | 'invoices' | 'statement'>('overview')
  const [selected, setSelected] = useState<Customer | null>(null)
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [form, setForm] = useState({ name: '', phone: '', email: '', address: '', type: 'retail', creditLimit: '', notes: '' })
  const [saving, setSaving] = useState(false)
  const [creditUpdate, setCreditUpdate] = useState({ onTimePayments: '', latePayments: '', defaultedPayments: '' })

  const now = new Date()
  const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0]
  const today = now.toISOString().split('T')[0]
  const [stmtFrom, setStmtFrom] = useState(firstOfMonth)
  const [stmtTo, setStmtTo] = useState(today)

  const load = () => {
    fetch('/api/customers')
      .then(r => r.json()).catch(() => ({ customers: [] }))
      .then(d => { setCustomers(d.customers || []); setLoading(false) })
  }

  useEffect(() => { load() }, [])

  const save = async () => {
    if (!form.name) return
    setSaving(true)
    const res = await fetch('/api/customers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...form, creditLimit: parseFloat(form.creditLimit) || 0 })
    })
    if (res.ok) {
      load()
      setForm({ name: '', phone: '', email: '', address: '', type: 'retail', creditLimit: '', notes: '' })
      setActiveTab('list')
    }
    setSaving(false)
  }

  const updateCreditHistory = async (customer: Customer) => {
    await fetch(`/api/customers/${customer.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        onTimePayments:   (customer.onTimePayments   || 0) + parseInt(creditUpdate.onTimePayments   || '0'),
        latePayments:     (customer.latePayments     || 0) + parseInt(creditUpdate.latePayments     || '0'),
        defaultedPayments:(customer.defaultedPayments|| 0) + parseInt(creditUpdate.defaultedPayments|| '0'),
      })
    })
    setCreditUpdate({ onTimePayments: '', latePayments: '', defaultedPayments: '' })
    load()
    const res = await fetch(`/api/customers/${customer.id}`).catch(() => null)
    if (res?.ok) {
      const data = await res.json().catch(() => null)
      if (data?.customer) setSelected(data.customer)
    }
  }

  const openStatement = (c: Customer) => {
    window.open(`/api/statements?customerId=${c.id}&from=${stmtFrom}&to=${stmtTo}`, '_blank')
  }

  const filtered = customers.filter(c => {
    const matchSearch = c.name.toLowerCase().includes(search.toLowerCase()) || (c.phone || '').includes(search)
    const matchType = typeFilter === 'all' || c.type === typeFilter
    return matchSearch && matchType
  })

  const totalRevenue = customers.reduce((s, c) => s + c.invoices.reduce((si, i) => si + i.total, 0), 0)
  const totalOutstanding = customers.reduce((s, c) => s + c.invoices.filter(i => i.status !== 'paid').reduce((si, i) => si + (i.total - i.amountPaid), 0), 0)
  const highRiskCount = customers.filter(c => c.credibility?.riskLevel === 'high' || c.credibility?.riskLevel === 'very_high').length

  if (loading) return <Loading />

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Customers</div>
          <div className="page-sub">Manage customers with AI-powered credibility scoring</div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn" onClick={() => setActiveTab('add')}>+ Add Customer</button>
          <a href="/invoices" className="btn btn-primary">Create Invoice</a>
        </div>
      </div>

      <div className="metric-grid">
        {[
          { label: 'Total Customers', value: customers.length.toString(), color: 'blue', sub: `${customers.filter(c => c.type === 'wholesale').length} wholesale` },
          { label: 'Total Revenue', value: 'TZS ' + fmtShort(totalRevenue), color: 'green', sub: 'All invoices' },
          { label: 'Outstanding', value: 'TZS ' + fmtShort(totalOutstanding), color: 'amber', sub: 'Unpaid invoices' },
          { label: 'High Risk', value: highRiskCount.toString(), color: highRiskCount > 0 ? 'red' : 'green', sub: 'Credibility alerts' },
        ].map(m => (
          <div key={m.label} className={`metric-card ${m.color}`}>
            <div className="metric-label">{m.label}</div>
            <div className={`metric-value ${m.color}`}>{m.value}</div>
            <div className="metric-sub">{m.sub}</div>
          </div>
        ))}
      </div>

      <div className="tab-bar">
        {[['list', 'All Customers'], ['add', 'Add Customer'], ...(selected ? [['detail', selected.name]] : [])].map(([k, v]) => (
          <div key={k} className={`tab ${activeTab === k ? 'active' : ''}`} onClick={() => setActiveTab(k as any)}>{v}</div>
        ))}
      </div>

      {activeTab === 'list' && (
        <div className="card">
          <div className="card-header">
            <h3>Customer List</h3>
            <div style={{ display: 'flex', gap: 8 }}>
              <input type="text" placeholder="Search..." value={search} onChange={e => setSearch(e.target.value)} style={{ width: 180, padding: '5px 10px', fontSize: 12 }} />
              <select value={typeFilter} onChange={e => setTypeFilter(e.target.value)} style={{ fontSize: 12, padding: '5px 8px' }}>
                <option value="all">All Types</option>
                <option value="retail">Retail</option>
                <option value="wholesale">Wholesale</option>
                <option value="vip">VIP</option>
              </select>
            </div>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table" style={{ minWidth: 720 }}>
              <thead>
                <tr>
                  <th>Customer</th><th>Type</th><th>Credit Score</th><th>Risk</th>
                  <th style={{ textAlign: 'right' }}>Revenue</th>
                  <th style={{ textAlign: 'right' }}>Outstanding</th>
                  <th>Credit Limit</th><th></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(c => {
                  const totalInvoiced = c.invoices.reduce((s, i) => s + i.total, 0)
                  const outstanding = c.invoices.filter(i => i.status !== 'paid').reduce((s, i) => s + (i.total - i.amountPaid), 0)
                  const sc = SCORE_COLOR(c.credibility?.score || 50)
                  const rc = RISK_COLORS[c.credibility?.riskLevel || 'medium']
                  const typeColors: Record<string,{color:string;bg:string}> = {
                    retail:    { color: 'var(--nx-blue)',  bg: 'var(--nx-blue-dim)' },
                    wholesale: { color: 'var(--nx-green)', bg: 'var(--nx-green-dim)' },
                    vip:       { color: 'var(--nx-amber)', bg: 'var(--nx-amber-dim)' },
                  }
                  const tc = typeColors[c.type] || typeColors.retail
                  return (
                    <tr key={c.id}>
                      <td>
                        <div style={{ fontWeight: 600, fontSize: 13 }}>{c.name}</div>
                        <div style={{ fontSize: 11, color: 'var(--nx-text3)' }}>{c.phone || '—'} · {c.invoices.length} invoices</div>
                      </td>
                      <td>
                        <span style={{ background: tc.bg, color: tc.color, fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 20, textTransform: 'uppercase' }}>{c.type}</span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <div style={{ width: 60, height: 6, background: 'var(--nx-surface3)', borderRadius: 3, overflow: 'hidden' }}>
                            <div style={{ width: `${c.credibility?.score || 50}%`, height: '100%', background: sc.color, borderRadius: 3 }} />
                          </div>
                          <span style={{ fontSize: 12, fontWeight: 700, color: sc.color }}>{c.credibility?.score || 50}</span>
                        </div>
                      </td>
                      <td>
                        <span style={{ background: rc.bg, color: rc.color, fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 20 }}>{rc.label}</span>
                      </td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--nx-mono)', fontSize: 12, color: 'var(--nx-green)' }}>{fmt(totalInvoiced)}</td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--nx-mono)', fontSize: 12, color: outstanding > 0 ? 'var(--nx-amber)' : 'var(--nx-text3)' }}>
                        {outstanding > 0 ? fmt(outstanding) : '—'}
                      </td>
                      <td style={{ fontSize: 12, color: 'var(--nx-text2)' }}>{c.creditLimit > 0 ? fmt(c.creditLimit) : 'None'}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 4 }}>
                          <button className="btn btn-sm" onClick={() => { setSelected(c); setDetailTab('overview'); setActiveTab('detail') }}>View →</button>
                          <button className="btn btn-sm" onClick={() => { setSelected(c); setDetailTab('statement'); setActiveTab('detail') }} title="Statement">📄 Stmt</button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
                {filtered.length === 0 && (
                  <tr><td colSpan={8} style={{ textAlign: 'center', color: 'var(--nx-text3)', padding: '2rem' }}>No customers found</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'add' && (
        <div className="card" style={{ maxWidth: 580 }}>
          <div className="card-header"><h3>New Customer</h3></div>
          <div className="card-body">
            <div className="form-group">
              <label className="form-label">Customer Name *</label>
              <input type="text" placeholder="e.g. Acme Trading Co" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Phone</label>
                <input type="text" placeholder="+255 7XX XXX XXX" value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} />
              </div>
              <div className="form-group">
                <label className="form-label">Email</label>
                <input type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Customer Type</label>
                <select value={form.type} onChange={e => setForm(f => ({ ...f, type: e.target.value }))}>
                  <option value="retail">Retail</option>
                  <option value="wholesale">Wholesale</option>
                  <option value="vip">VIP</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Credit Limit (TZS)</label>
                <input type="number" placeholder="0 = no credit" value={form.creditLimit} onChange={e => setForm(f => ({ ...f, creditLimit: e.target.value }))} />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Address</label>
              <input type="text" value={form.address} onChange={e => setForm(f => ({ ...f, address: e.target.value }))} />
            </div>
            <div className="form-group">
              <label className="form-label">Notes</label>
              <textarea rows={2} value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
            </div>
            <button className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', padding: 10 }} onClick={save} disabled={saving}>
              {saving ? 'Saving...' : 'Add Customer'}
            </button>
          </div>
        </div>
      )}

      {activeTab === 'detail' && selected && (() => {
        const sc = SCORE_COLOR(selected.credibility?.score || 50)
        const rc = RISK_COLORS[selected.credibility?.riskLevel || 'medium']
        const totalInvoiced = selected.invoices.reduce((s, i) => s + i.total, 0)
        const outstanding = selected.invoices.filter(i => i.status !== 'paid').reduce((s, i) => s + (i.total - i.amountPaid), 0)

        const stmtInvoices = selected.invoices.filter(inv => {
          const d = new Date(inv.issueDate)
          return d >= new Date(stmtFrom) && d <= new Date(stmtTo + 'T23:59:59')
        })
        const stmtTotal = stmtInvoices.reduce((s, i) => s + i.total, 0)
        const stmtPaid  = stmtInvoices.reduce((s, i) => s + i.amountPaid, 0)
        const stmtBal   = stmtTotal - stmtPaid

        return (
          <div>
            <div style={{ display: 'flex', gap: 0, marginBottom: '1.25rem', borderBottom: '1px solid var(--nx-border)' }}>
              {[
                { id: 'overview',  label: 'Overview' },
                { id: 'invoices',  label: `Invoices (${selected.invoices.length})` },
                { id: 'statement', label: '📄 Statement' },
              ].map(t => (
                <button key={t.id} onClick={() => setDetailTab(t.id as any)} style={{
                  padding: '10px 18px', fontSize: 13, fontWeight: detailTab === t.id ? 700 : 400,
                  color: detailTab === t.id ? 'var(--nx-accent)' : 'var(--nx-text2)',
                  background: 'none', border: 'none', borderBottom: `2px solid ${detailTab === t.id ? 'var(--nx-accent)' : 'transparent'}`,
                  cursor: 'pointer', fontFamily: 'var(--nx-font)', marginBottom: -1,
                }}>{t.label}</button>
              ))}
              <button onClick={() => openStatement(selected)} style={{
                marginLeft: 'auto', padding: '8px 14px', fontSize: 12, fontWeight: 600,
                color: 'var(--nx-accent)', background: 'var(--nx-accent-dim)', border: '1px solid var(--nx-accent)',
                borderRadius: 'var(--radius-md)', cursor: 'pointer', fontFamily: 'var(--nx-font)',
              }}>🖨 Print Statement</button>
            </div>

            {detailTab === 'overview' && (
              <div className="two-col" style={{ alignItems: 'start' }}>
                <div className="card">
                  <div className="card-header">
                    <div>
                      <h3>{selected.name}</h3>
                      <div style={{ fontSize: 11, color: 'var(--nx-text3)', marginTop: 2 }}>Since {new Date(selected.createdAt).toLocaleDateString()}</div>
                    </div>
                    <span style={{ background: rc.bg, color: rc.color, fontSize: 10, fontWeight: 700, padding: '3px 10px', borderRadius: 20 }}>{rc.label}</span>
                  </div>
                  <div className="card-body">
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                      <tbody>
                        {[
                          ['Phone', selected.phone || '—'],
                          ['Email', selected.email || '—'],
                          ['Address', selected.address || '—'],
                          ['Type', selected.type],
                          ['Credit Limit', selected.creditLimit > 0 ? fmt(selected.creditLimit) : 'None'],
                          ['Total Revenue', fmt(totalInvoiced)],
                          ['Outstanding', outstanding > 0 ? fmt(outstanding) : '✓ None'],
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
                  <div className="card-header" style={{ background: sc.bg }}>
                    <h3 style={{ color: sc.color }}>Credibility Score</h3>
                    <span style={{ fontSize: 11, color: sc.color, fontFamily: 'var(--nx-mono)' }}>Bank-grade assessment</span>
                  </div>
                  <div className="card-body">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 20, marginBottom: '1.25rem' }}>
                      <svg width="90" height="90" viewBox="0 0 90 90">
                        <circle cx="45" cy="45" r="36" fill="none" stroke="var(--nx-surface3)" strokeWidth="8" />
                        <circle cx="45" cy="45" r="36" fill="none" stroke={sc.color} strokeWidth="8"
                          strokeDasharray={`${(selected.credibility.score / 100) * 2 * Math.PI * 36} ${2 * Math.PI * 36}`}
                          strokeLinecap="round" transform="rotate(-90 45 45)" />
                        <text x="45" y="42" textAnchor="middle" fontSize="18" fontWeight="700" fill={sc.color}>{selected.credibility.score}</text>
                        <text x="45" y="56" textAnchor="middle" fontSize="10" fill="var(--nx-text3)">/ 100</text>
                      </svg>
                      <div>
                        <div style={{ fontSize: 18, fontWeight: 700, color: sc.color }}>{sc.label}</div>
                        <div style={{ fontSize: 12, color: 'var(--nx-text2)', marginTop: 4, maxWidth: 200, lineHeight: 1.5 }}>
                          {selected.credibility.recommendation}
                        </div>
                        {selected.credibility.maxCreditRecommended > 0 && (
                          <div style={{ marginTop: 8, fontSize: 12, fontWeight: 600, color: 'var(--nx-blue)' }}>
                            Recommended limit: {fmt(selected.credibility.maxCreditRecommended)}
                          </div>
                        )}
                      </div>
                    </div>
                    <div style={{ borderTop: '1px solid var(--nx-border)', paddingTop: '1rem' }}>
                      <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--nx-text3)', textTransform: 'uppercase', marginBottom: 10 }}>Score Breakdown</div>
                      {Object.entries(selected.credibility.breakdown).map(([factor, points]) => (
                        <div key={factor} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                          <div style={{ fontSize: 12, flex: 1, color: 'var(--nx-text2)' }}>{factor}</div>
                          <div style={{ width: 80, height: 5, background: 'var(--nx-surface3)', borderRadius: 3, overflow: 'hidden' }}>
                            <div style={{ width: `${Math.abs(points) * 3}%`, height: '100%', background: points < 0 ? 'var(--nx-red)' : 'var(--nx-green)', borderRadius: 3 }} />
                          </div>
                          <div style={{ fontSize: 12, fontWeight: 700, color: points < 0 ? 'var(--nx-red)' : 'var(--nx-green)', width: 30, textAlign: 'right' }}>
                            {points > 0 ? '+' : ''}{points}
                          </div>
                        </div>
                      ))}
                    </div>
                    <div style={{ borderTop: '1px solid var(--nx-border)', paddingTop: '1rem', marginTop: '0.5rem' }}>
                      <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--nx-text3)', textTransform: 'uppercase', marginBottom: 10 }}>Update Payment History</div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, marginBottom: 10 }}>
                        {[
                          { key: 'onTimePayments',    label: 'On Time',  color: 'var(--nx-green)' },
                          { key: 'latePayments',      label: 'Late',     color: 'var(--nx-amber)' },
                          { key: 'defaultedPayments', label: 'Defaulted',color: 'var(--nx-red)' },
                        ].map(f => (
                          <div key={f.key}>
                            <div style={{ fontSize: 10, color: f.color, fontWeight: 600, marginBottom: 4 }}>{f.label}</div>
                            <input type="number" placeholder="+0"
                              value={creditUpdate[f.key as keyof typeof creditUpdate]}
                              onChange={e => setCreditUpdate(prev => ({ ...prev, [f.key]: e.target.value }))}
                              style={{ fontSize: 12 }} />
                            <div style={{ fontSize: 10, color: 'var(--nx-text3)', marginTop: 2 }}>
                              Current: {selected[f.key as keyof Customer] as number || 0}
                            </div>
                          </div>
                        ))}
                      </div>
                      <button className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', fontSize: 12, padding: '7px' }} onClick={() => updateCreditHistory(selected)}>
                        Update & Recalculate Score
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {detailTab === 'invoices' && (
              <div className="card">
                <div className="card-header">
                  <h3>Invoice History</h3>
                  <span style={{ fontSize: 12, color: 'var(--nx-text2)' }}>{selected.invoices.length} invoices · {fmt(totalInvoiced)} total</span>
                </div>
                {selected.invoices.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--nx-text3)', fontSize: 13 }}>No invoices yet</div>
                ) : (
                  <table className="data-table">
                    <thead>
                      <tr><th>Invoice #</th><th>Date</th><th>Total</th><th>Paid</th><th>Balance</th><th>Status</th></tr>
                    </thead>
                    <tbody>
                      {selected.invoices.map(inv => {
                        const bal = inv.total - inv.amountPaid
                        const invSc = STATUS_COLORS[inv.status] || STATUS_COLORS.draft
                        return (
                          <tr key={inv.id}>
                            <td style={{ fontFamily: 'var(--nx-mono)', fontSize: 12, fontWeight: 600 }}>{inv.number || '—'}</td>
                            <td style={{ fontSize: 12 }}>{new Date(inv.issueDate).toLocaleDateString()}</td>
                            <td className="amount blue">{fmt(inv.total)}</td>
                            <td className="amount positive">{fmt(inv.amountPaid)}</td>
                            <td style={{ fontFamily: 'var(--nx-mono)', fontSize: 12, color: bal > 0 ? 'var(--nx-red)' : 'var(--nx-green)', fontWeight: 600 }}>
                              {bal > 0 ? fmt(bal) : '✓ Paid'}
                            </td>
                            <td>
                              <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 20, textTransform: 'uppercase', background: invSc.bg, color: invSc.color }}>{inv.status}</span>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {detailTab === 'statement' && (
              <div>
                <div className="card" style={{ marginBottom: '1.25rem' }}>
                  <div className="card-header"><h3>Statement of Account — {selected.name}</h3></div>
                  <div className="card-body">
                    <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}>
                      <div className="form-group" style={{ margin: 0 }}>
                        <label className="form-label">From</label>
                        <input type="date" value={stmtFrom} onChange={e => setStmtFrom(e.target.value)} />
                      </div>
                      <div className="form-group" style={{ margin: 0 }}>
                        <label className="form-label">To</label>
                        <input type="date" value={stmtTo} onChange={e => setStmtTo(e.target.value)} />
                      </div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {[
                          { label: 'This Month', from: firstOfMonth, to: today },
                          { label: 'Last Month', from: new Date(now.getFullYear(), now.getMonth()-1, 1).toISOString().split('T')[0], to: new Date(now.getFullYear(), now.getMonth(), 0).toISOString().split('T')[0] },
                          { label: 'This Year',  from: `${now.getFullYear()}-01-01`, to: today },
                          { label: 'All Time',   from: '2000-01-01', to: today },
                        ].map(p => (
                          <button key={p.label} className="btn btn-sm" onClick={() => { setStmtFrom(p.from); setStmtTo(p.to) }}>{p.label}</button>
                        ))}
                      </div>
                      <button className="btn btn-primary" style={{ marginLeft: 'auto' }} onClick={() => openStatement(selected)}>
                        🖨 Print / Save PDF
                      </button>
                    </div>
                  </div>
                </div>

                <div className="card">
                  <div className="card-header">
                    <h3>Preview</h3>
                    <span style={{ fontSize: 12, color: 'var(--nx-text3)' }}>
                      {new Date(stmtFrom).toLocaleDateString()} – {new Date(stmtTo).toLocaleDateString()}
                    </span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, padding: '1rem 1.25rem', borderBottom: '1px solid var(--nx-border)' }}>
                    {[
                      { label: 'Total Invoiced', value: fmt(stmtTotal), color: 'var(--nx-blue)' },
                      { label: 'Total Paid',     value: fmt(stmtPaid),  color: 'var(--nx-green)' },
                      { label: 'Balance Due',    value: fmt(stmtBal),   color: stmtBal > 0 ? 'var(--nx-amber)' : 'var(--nx-green)' },
                    ].map(s => (
                      <div key={s.label} style={{ background: 'var(--nx-surface2)', borderRadius: 'var(--radius-md)', padding: '12px 14px', textAlign: 'center' }}>
                        <div style={{ fontSize: 10, color: 'var(--nx-text3)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 6 }}>{s.label}</div>
                        <div style={{ fontSize: 16, fontWeight: 800, fontFamily: 'var(--nx-mono)', color: s.color }}>{s.value}</div>
                      </div>
                    ))}
                  </div>
                  {stmtInvoices.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '2.5rem', color: 'var(--nx-text3)' }}>No invoices in this date range</div>
                  ) : (
                    <table className="data-table">
                      <thead>
                        <tr><th>Invoice #</th><th>Date</th><th>Due Date</th><th style={{ textAlign: 'right' }}>Total</th><th style={{ textAlign: 'right' }}>Paid</th><th style={{ textAlign: 'right' }}>Balance</th><th>Status</th></tr>
                      </thead>
                      <tbody>
                        {stmtInvoices.map(inv => {
                          const bal = inv.total - inv.amountPaid
                          const invSc = STATUS_COLORS[inv.status] || STATUS_COLORS.draft
                          return (
                            <tr key={inv.id}>
                              <td style={{ fontFamily: 'var(--nx-mono)', fontSize: 12, fontWeight: 600 }}>{inv.number || '—'}</td>
                              <td style={{ fontSize: 12 }}>{new Date(inv.issueDate).toLocaleDateString()}</td>
                              <td style={{ fontSize: 12, color: 'var(--nx-text3)' }}>{inv.dueDate ? new Date(inv.dueDate).toLocaleDateString() : '—'}</td>
                              <td style={{ textAlign: 'right', fontFamily: 'var(--nx-mono)', fontSize: 12 }}>{fmt(inv.total)}</td>
                              <td style={{ textAlign: 'right', fontFamily: 'var(--nx-mono)', fontSize: 12, color: 'var(--nx-green)' }}>{fmt(inv.amountPaid)}</td>
                              <td style={{ textAlign: 'right', fontFamily: 'var(--nx-mono)', fontSize: 12, fontWeight: 700, color: bal > 0 ? 'var(--nx-red)' : 'var(--nx-green)' }}>
                                {bal > 0 ? fmt(bal) : '✓'}
                              </td>
                              <td>
                                <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 20, textTransform: 'uppercase', background: invSc.bg, color: invSc.color }}>{inv.status}</span>
                              </td>
                            </tr>
                          )
                        })}
                        <tr style={{ background: 'var(--nx-surface2)', fontWeight: 700 }}>
                          <td colSpan={3} style={{ fontWeight: 700, fontSize: 12 }}>TOTAL</td>
                          <td style={{ textAlign: 'right', fontFamily: 'var(--nx-mono)', fontSize: 12 }}>{fmt(stmtTotal)}</td>
                          <td style={{ textAlign: 'right', fontFamily: 'var(--nx-mono)', fontSize: 12, color: 'var(--nx-green)' }}>{fmt(stmtPaid)}</td>
                          <td style={{ textAlign: 'right', fontFamily: 'var(--nx-mono)', fontSize: 12, fontWeight: 800, color: stmtBal > 0 ? 'var(--nx-amber)' : 'var(--nx-green)' }}>{fmt(stmtBal)}</td>
                          <td></td>
                        </tr>
                      </tbody>
                    </table>
                  )}
                  {stmtBal > 0 && (
                    <div style={{ margin: '0 1.25rem 1.25rem', padding: '10px 14px', background: 'var(--nx-amber-dim)', border: '1px solid var(--nx-amber)', borderRadius: 'var(--radius-md)', fontSize: 12, color: 'var(--nx-amber)' }}>
                      ⚠ Outstanding balance of <strong>{fmt(stmtBal)}</strong> — please arrange payment.
                    </div>
                  )}
                  {stmtBal <= 0 && stmtInvoices.length > 0 && (
                    <div style={{ margin: '0 1.25rem 1.25rem', padding: '10px 14px', background: 'var(--nx-green-dim)', border: '1px solid var(--nx-green)', borderRadius: 'var(--radius-md)', fontSize: 12, color: 'var(--nx-green)' }}>
                      ✓ Account is clear — no outstanding balance.
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )
      })()}
    </div>
  )
}