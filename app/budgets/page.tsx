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

const EXPENSE_CATEGORIES = [
  'Payroll', 'Rent', 'Inventory Purchase', 'Logistics', 'Utilities',
  'Marketing', 'Maintenance', 'Tax', 'Insurance', 'Travel', 'Entertainment',
  'Office Supplies', 'Equipment', 'Software', 'Other'
]

interface Budget {
  id: string
  name: string
  category: string
  amount: number
  period: string
  startDate: string
  endDate: string
  notes?: string
  spent: number
  remaining: number
  percentUsed: number
  isOverBudget: boolean
  daysRemaining: number
  daysElapsed: number
  daysTotal: number
  isOnTrack: boolean
  projectedTotal: number
}

export default function BudgetsPage() {
  const [budgets, setBudgets] = useState<Budget[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    name: '', category: 'Payroll', amount: '',
    period: 'monthly',
    startDate: new Date().toISOString().split('T')[0],
    endDate: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).toISOString().split('T')[0],
    notes: ''
  })

  const load = () => {
    fetch('/api/budgets')
      .then(r => r.json()).catch(() => ({ budgets: [] }))
      .then(d => { setBudgets(d.budgets || []); setLoading(false) })
  }

  useEffect(() => { load() }, [])

  const save = async () => {
    if (!form.name || !form.amount) return
    setSaving(true)
    const res = await fetch('/api/budgets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form)
    })
    if (res.ok) {
      load()
      setShowForm(false)
      setForm({ name: '', category: 'Payroll', amount: '', period: 'monthly', startDate: new Date().toISOString().split('T')[0], endDate: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).toISOString().split('T')[0], notes: '' })
    }
    setSaving(false)
  }

  const deleteBudget = async (id: string) => {
    await fetch(`/api/budgets?id=${id}`, { method: 'DELETE' })
    load()
  }

  const getBarColor = (budget: Budget) => {
    if (budget.isOverBudget) return 'var(--nx-red)'
    if (budget.percentUsed >= 85) return 'var(--nx-amber)'
    if (budget.percentUsed >= 60) return 'var(--nx-blue)'
    return 'var(--nx-green)'
  }

  const getStatusLabel = (budget: Budget) => {
    if (budget.isOverBudget) return { label: 'OVER BUDGET', color: 'var(--nx-red)', bg: 'var(--nx-red-dim)' }
    if (budget.percentUsed >= 85) return { label: 'CRITICAL', color: 'var(--nx-amber)', bg: 'var(--nx-amber-dim)' }
    if (!budget.isOnTrack) return { label: 'OFF TRACK', color: 'var(--nx-amber)', bg: 'var(--nx-amber-dim)' }
    return { label: 'ON TRACK', color: 'var(--nx-green)', bg: 'var(--nx-green-dim)' }
  }

  const totalBudgeted = budgets.reduce((s, b) => s + b.amount, 0)
  const totalSpent = budgets.reduce((s, b) => s + b.spent, 0)
  const overBudgetCount = budgets.filter(b => b.isOverBudget).length
  const onTrackCount = budgets.filter(b => b.isOnTrack && !b.isOverBudget).length

  if (loading) return <Loading />

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Budget Tracker</div>
          <div className="page-sub">Set spending limits and track usage against real transaction data</div>
        </div>
        <button className="btn btn-primary" onClick={() => setShowForm(!showForm)}>
          {showForm ? 'Cancel' : '+ New Budget'}
        </button>
      </div>

      <div className="metric-grid">
        {[
          { label: 'Total Budgeted', value: 'TZS ' + fmtShort(totalBudgeted), color: 'blue', sub: `${budgets.length} budgets` },
          { label: 'Total Spent', value: 'TZS ' + fmtShort(totalSpent), color: totalSpent > totalBudgeted ? 'red' : 'amber', sub: `${Math.round((totalSpent / totalBudgeted) * 100) || 0}% of total budget` },
          { label: 'Remaining', value: 'TZS ' + fmtShort(totalBudgeted - totalSpent), color: totalSpent > totalBudgeted ? 'red' : 'green', sub: 'Across all budgets' },
          { label: 'Over Budget', value: overBudgetCount.toString(), color: overBudgetCount > 0 ? 'red' : 'green', sub: `${onTrackCount} on track` },
        ].map(m => (
          <div key={m.label} className={`metric-card ${m.color}`}>
            <div className="metric-label">{m.label}</div>
            <div className={`metric-value ${m.color}`}>{m.value}</div>
            <div className="metric-sub">{m.sub}</div>
          </div>
        ))}
      </div>

      {showForm && (
        <div className="card" style={{ marginBottom: '1.25rem' }}>
          <div className="card-header"><h3>New Budget</h3></div>
          <div className="card-body">
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Budget Name *</label>
                <input type="text" placeholder="e.g. March Payroll Budget" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
              </div>
              <div className="form-group">
                <label className="form-label">Expense Category *</label>
                <select value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}>
                  {EXPENSE_CATEGORIES.map(c => <option key={c}>{c}</option>)}
                </select>
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Budget Amount (TZS) *</label>
                <input type="number" placeholder="0" value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} />
              </div>
              <div className="form-group">
                <label className="form-label">Period</label>
                <select value={form.period} onChange={e => setForm(f => ({ ...f, period: e.target.value }))}>
                  <option value="monthly">Monthly</option>
                  <option value="quarterly">Quarterly</option>
                  <option value="yearly">Yearly</option>
                  <option value="custom">Custom</option>
                </select>
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Start Date *</label>
                <input type="date" value={form.startDate} onChange={e => setForm(f => ({ ...f, startDate: e.target.value }))} />
              </div>
              <div className="form-group">
                <label className="form-label">End Date *</label>
                <input type="date" value={form.endDate} onChange={e => setForm(f => ({ ...f, endDate: e.target.value }))} />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Notes</label>
              <textarea rows={2} value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} placeholder="Any notes about this budget..." />
            </div>
            <button className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', padding: 10 }} onClick={save} disabled={saving}>
              {saving ? 'Saving...' : 'Create Budget'}
            </button>
          </div>
        </div>
      )}

      {budgets.length === 0 ? (
        <div className="card">
          <div style={{ textAlign: 'center', padding: '4rem', color: 'var(--nx-text3)' }}>
            <div style={{ fontSize: 32, marginBottom: 12 }}>◎</div>
            <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 8 }}>No budgets yet</div>
            <div style={{ fontSize: 13, marginBottom: 20 }}>Create a budget to start tracking your spending limits.</div>
            <button className="btn btn-primary" onClick={() => setShowForm(true)}>+ Create First Budget</button>
          </div>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '1rem' }}>
          {budgets.map(budget => {
            const status = getStatusLabel(budget)
            const barColor = getBarColor(budget)
            return (
              <div key={budget.id} className="card">
                <div className="card-header">
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 14 }}>{budget.name}</div>
                    <div style={{ fontSize: 11, color: 'var(--nx-text3)', marginTop: 2 }}>
                      {budget.category} · {budget.period} · {budget.daysRemaining} days left
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: status.bg, color: status.color }}>{status.label}</span>
                    <button onClick={() => deleteBudget(budget.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--nx-text3)', fontSize: 16 }}>×</button>
                  </div>
                </div>
                <div className="card-body">
                  <div style={{ marginBottom: '1rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                      <span style={{ fontSize: 12, color: 'var(--nx-text2)' }}>Spent</span>
                      <span style={{ fontSize: 12, fontWeight: 700, color: barColor }}>{budget.percentUsed}%</span>
                    </div>
                    <div style={{ height: 10, background: 'var(--nx-surface3)', borderRadius: 5, overflow: 'hidden', position: 'relative' }}>
                      <div style={{ height: '100%', width: `${Math.min(100, budget.percentUsed)}%`, background: barColor, borderRadius: 5, transition: 'width 0.5s' }} />
                      {budget.daysTotal > 0 && (
                        <div style={{ position: 'absolute', top: 0, left: `${Math.min(100, Math.round((budget.daysElapsed / budget.daysTotal) * 100))}%`, width: 2, height: '100%', background: 'var(--nx-text3)', opacity: 0.5 }} />
                      )}
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4, fontSize: 10, color: 'var(--nx-text3)' }}>
                      <span>TZS 0</span>
                      <span style={{ color: 'var(--nx-text2)', fontSize: 11 }}>Budget: {fmt(budget.amount)}</span>
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                    {[
                      { label: 'Spent', value: fmt(budget.spent), color: budget.isOverBudget ? 'var(--nx-red)' : 'var(--nx-text)' },
                      { label: 'Remaining', value: fmt(Math.max(0, budget.remaining)), color: budget.remaining < 0 ? 'var(--nx-red)' : 'var(--nx-green)' },
                      { label: 'Projected', value: fmt(budget.projectedTotal), color: budget.projectedTotal > budget.amount ? 'var(--nx-red)' : 'var(--nx-blue)' },
                    ].map(s => (
                      <div key={s.label} style={{ background: 'var(--nx-surface2)', borderRadius: 'var(--radius-md)', padding: '8px 10px', textAlign: 'center' }}>
                        <div style={{ fontSize: 10, color: 'var(--nx-text3)', marginBottom: 4, textTransform: 'uppercase', fontWeight: 700 }}>{s.label}</div>
                        <div style={{ fontSize: 11, fontWeight: 700, fontFamily: 'var(--nx-mono)', color: s.color }}>{s.value}</div>
                      </div>
                    ))}
                  </div>

                  {budget.isOverBudget && (
                    <div style={{ marginTop: 10, padding: '8px 10px', background: 'var(--nx-red-dim)', borderRadius: 'var(--radius-md)', fontSize: 12, color: 'var(--nx-red)', fontWeight: 600 }}>
                      ⚠ Over budget by {fmt(Math.abs(budget.remaining))}
                    </div>
                  )}

                  {!budget.isOverBudget && budget.projectedTotal > budget.amount && (
                    <div style={{ marginTop: 10, padding: '8px 10px', background: 'var(--nx-amber-dim)', borderRadius: 'var(--radius-md)', fontSize: 12, color: 'var(--nx-amber)' }}>
                      At this rate you will exceed budget by {fmt(budget.projectedTotal - budget.amount)}
                    </div>
                  )}

                  <div style={{ marginTop: 10 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4, fontSize: 11, color: 'var(--nx-text3)' }}>
                      <span>Time elapsed</span>
                      <span>{Math.round((budget.daysElapsed / budget.daysTotal) * 100) || 0}%</span>
                    </div>
                    <div style={{ height: 4, background: 'var(--nx-surface3)', borderRadius: 2, overflow: 'hidden' }}>
                      <div style={{ height: '100%', width: `${Math.min(100, Math.round((budget.daysElapsed / budget.daysTotal) * 100))}%`, background: 'var(--nx-text3)', borderRadius: 2 }} />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 2, fontSize: 10, color: 'var(--nx-text3)' }}>
                      <span>{new Date(budget.startDate).toLocaleDateString()}</span>
                      <span>{new Date(budget.endDate).toLocaleDateString()}</span>
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}