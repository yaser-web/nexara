'use client'
import { useState, useEffect } from 'react'
import Loading from '@/components/Loading'

const CATEGORIES = {
  sale: ['Retail', 'Wholesale', 'Services', 'Export', 'Online', 'Contract', 'Other'],
  expense: ['Payroll', 'Rent', 'Inventory Purchase', 'Logistics', 'Utilities', 'Marketing', 'Maintenance', 'Tax', 'Insurance', 'Other'],
  debt: ['Bank Loan', 'Overdraft', 'Supplier Credit', 'Equipment Finance', 'Mortgage', 'Other'],
  credit: ['Customer Advance', 'Accounts Receivable', 'Grant', 'Investment', 'Deposit', 'Other'],
}

const TYPE_CONFIG = {
  sale:    { label: 'Sale',    color: 'var(--nx-green)',  bg: 'var(--nx-green-dim)',  sign: '+' },
  expense: { label: 'Expense', color: 'var(--nx-red)',    bg: 'var(--nx-red-dim)',    sign: '-' },
  debt:    { label: 'Debt',    color: 'var(--nx-amber)',  bg: 'var(--nx-amber-dim)',  sign: '-' },
  credit:  { label: 'Credit',  color: 'var(--nx-blue)',   bg: 'var(--nx-blue-dim)',   sign: '+' },
}

interface Transaction {
  id: string
  type: string
  description: string
  amount: number
  category: string
  date: string
  counterparty?: string
  notes?: string
  isPaid?: boolean
  dueDate?: string
}

export default function LogPage() {
  const [activeType, setActiveType] = useState<keyof typeof CATEGORIES>('sale')
  const [form, setForm] = useState({
    description: '', amount: '', category: CATEGORIES.sale[0],
    date: new Date().toISOString().split('T')[0],
    counterparty: '', notes: '', dueDate: '', isPaid: false,
  })
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [filter, setFilter] = useState('all')
  const [success, setSuccess] = useState(false)

  useEffect(() => {
    fetch('/api/transactions')
      .then(r => r.json())
      .catch(() => ({ transactions: [] }))
      .then(d => { setTransactions(d.transactions || []); setLoading(false) })
  }, [])

  const handleTypeChange = (type: keyof typeof CATEGORIES) => {
    setActiveType(type)
    setForm(f => ({ ...f, category: CATEGORIES[type][0] }))
  }

  const handleSubmit = async () => {
    if (!form.description || !form.amount || !form.date) return
    setSaving(true)
    const res = await fetch('/api/transactions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: activeType,
        description: form.description,
        amount: parseFloat(form.amount),
        category: form.category,
        date: form.date,
        counterparty: form.counterparty || undefined,
        notes: form.notes || undefined,
        dueDate: form.dueDate || undefined,
        isPaid: form.isPaid,
      })
    })
    const data = await res.json().catch(() => ({}))
    if (data.transaction) {
      setTransactions(prev => [data.transaction, ...prev])
      setForm(f => ({ ...f, description: '', amount: '', counterparty: '', notes: '', dueDate: '' }))
      setSuccess(true)
      setTimeout(() => setSuccess(false), 3000)
    }
    setSaving(false)
  }

  const handleDelete = async (id: string) => {
    await fetch(`/api/transactions/${id}`, { method: 'DELETE' })
    setTransactions(prev => prev.filter(t => t.id !== id))
  }

  const filtered = filter === 'all' ? transactions : transactions.filter(t => t.type === filter)

  const fmtShort = (n: number) => {
    if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M'
    if (n >= 1000) return (n / 1000).toFixed(0) + 'K'
    return Math.round(n).toString()
  }

  if (loading) return <Loading />

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Log Entry</div>
          <div className="page-sub">Record sales, expenses, debts and credits into your business ledger</div>
        </div>
      </div>

      <div className="two-col" style={{ alignItems: 'start' }}>
        <div className="card">
          <div className="card-header">
            <h3>New Entry</h3>
            {success && (
              <span style={{ fontSize: 12, color: 'var(--nx-green)', fontWeight: 600 }}>✓ Saved successfully</span>
            )}
          </div>
          <div className="card-body">
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6, marginBottom: '1.25rem' }}>
              {(Object.keys(CATEGORIES) as Array<keyof typeof CATEGORIES>).map(type => {
                const cfg = TYPE_CONFIG[type]
                const active = activeType === type
                return (
                  <button key={type} onClick={() => handleTypeChange(type)} style={{
                    padding: '8px 6px', borderRadius: 'var(--radius-md)',
                    border: `1.5px solid ${active ? cfg.color : 'var(--nx-border2)'}`,
                    background: active ? cfg.bg : 'var(--nx-surface2)',
                    color: active ? cfg.color : 'var(--nx-text2)',
                    fontFamily: 'var(--nx-font)', fontSize: 13,
                    fontWeight: active ? 700 : 400, cursor: 'pointer', transition: 'all 0.12s',
                  }}>
                    {cfg.sign} {cfg.label}
                  </button>
                )
              })}
            </div>

            <div className="form-group">
              <label className="form-label">Description *</label>
              <input type="text"
                placeholder={
                  activeType === 'sale' ? 'e.g. Electronics batch — Client A' :
                  activeType === 'expense' ? 'e.g. Staff salaries — March' :
                  activeType === 'debt' ? 'e.g. Bank loan — Equipment' :
                  'e.g. Advance from Client B'
                }
                value={form.description}
                onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
              />
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Amount (TZS) *</label>
                <input type="number" placeholder="0" value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} />
              </div>
              <div className="form-group">
                <label className="form-label">Date *</label>
                <input type="date" value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))} />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Category</label>
              <select value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}>
                {CATEGORIES[activeType].map(c => <option key={c}>{c}</option>)}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">
                {activeType === 'sale' ? 'Customer' : activeType === 'expense' ? 'Vendor / Payee' : activeType === 'debt' ? 'Lender / Creditor' : 'Client'}
              </label>
              <input type="text" placeholder="Name of party (optional)" value={form.counterparty} onChange={e => setForm(f => ({ ...f, counterparty: e.target.value }))} />
            </div>

            {(activeType === 'debt' || activeType === 'credit') && (
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Due Date</label>
                  <input type="date" value={form.dueDate} onChange={e => setForm(f => ({ ...f, dueDate: e.target.value }))} />
                </div>
                {activeType === 'debt' && (
                  <div className="form-group" style={{ display: 'flex', alignItems: 'flex-end', paddingBottom: 2 }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 13 }}>
                      <input type="checkbox" style={{ width: 'auto', accentColor: 'var(--nx-green)' }}
                        checked={form.isPaid} onChange={e => setForm(f => ({ ...f, isPaid: e.target.checked }))} />
                      Mark as paid
                    </label>
                  </div>
                )}
              </div>
            )}

            <div className="form-group">
              <label className="form-label">Notes (optional)</label>
              <textarea rows={2} placeholder="Any additional details..." value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
            </div>

            <button className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', padding: '10px' }}
              onClick={handleSubmit} disabled={saving}>
              {saving ? 'Saving...' : `Save ${TYPE_CONFIG[activeType].label}`}
            </button>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3>All Transactions</h3>
            <span style={{ fontSize: 12, color: 'var(--nx-text3)' }}>{filtered.length} entries</span>
          </div>

          <div style={{ padding: '0 1.125rem', borderBottom: '1px solid var(--nx-border)', display: 'flex', gap: 0 }}>
            {['all', 'sale', 'expense', 'debt', 'credit'].map(f => (
              <button key={f} onClick={() => setFilter(f)} style={{
                padding: '8px 14px', fontSize: 12,
                fontWeight: filter === f ? 700 : 400,
                color: filter === f ? 'var(--nx-accent)' : 'var(--nx-text3)',
                background: 'none', border: 'none',
                borderBottom: `2px solid ${filter === f ? 'var(--nx-accent)' : 'transparent'}`,
                cursor: 'pointer', fontFamily: 'var(--nx-font)',
                marginBottom: -1, textTransform: 'capitalize',
              }}>{f}</button>
            ))}
          </div>

          <div style={{ maxHeight: filtered.length > 0 ? 500 : 'none', overflowY: 'auto' }}>
            {filtered.length === 0 ? (
              <div style={{ textAlign: 'center', color: 'var(--nx-text3)', padding: '2rem 1rem', fontSize: 13 }}>
                No {filter === 'all' ? '' : filter} entries yet
              </div>
            ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Type</th><th>Description</th>
                  <th style={{ textAlign: 'right' }}>Amount</th>
                  <th style={{ textAlign: 'right' }}></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(t => (
                  <tr key={t.id}>
                    <td><span className={`badge badge-${t.type}`}>{t.type}</span></td>
                    <td>
                      <div style={{ fontSize: 13 }}>{t.description}</div>
                      <div style={{ fontSize: 11, color: 'var(--nx-text3)' }}>
                        {t.category} · {new Date(t.date).toLocaleDateString()}
                        {t.counterparty && ` · ${t.counterparty}`}
                      </div>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <span className={`amount ${t.type === 'sale' || t.type === 'credit' ? 'positive' : t.type === 'debt' ? 'amber' : 'negative'}`}>
                        {t.type === 'sale' || t.type === 'credit' ? '+' : '-'}{fmtShort(t.amount)}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <button onClick={() => handleDelete(t.id)}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--nx-text3)', fontSize: 16, padding: '0 4px' }}
                        title="Delete">×</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}