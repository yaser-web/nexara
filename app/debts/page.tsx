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

interface Transaction {
  id: string
  type: string
  description: string
  amount: number
  category: string
  date: string
  dueDate?: string
  counterparty?: string
  isPaid?: boolean
  notes?: string
}

export default function DebtsPage() {
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [loading, setLoading] = useState(true)
  const [aiInsight, setAiInsight] = useState('')
  const [analyzing, setAnalyzing] = useState(false)
  const [activeTab, setActiveTab] = useState<'debts' | 'credits'>('debts')

  useEffect(() => {
    const load = async () => {
      try {
        const data = await fetch('/api/transactions').then(r => r.json()).catch(() => ({ transactions: [] }))
        setTransactions(data.transactions || [])
      } catch {}
      setLoading(false)
    }
    load()
  }, [])

  const now = new Date()
  const debts = transactions.filter(t => t.type === 'debt')
  const credits = transactions.filter(t => t.type === 'credit')
  const unpaidDebts = debts.filter(t => !t.isPaid)
  const paidDebts = debts.filter(t => t.isPaid)
  const overdueDebts = unpaidDebts.filter(t => t.dueDate && new Date(t.dueDate) < now)
  const dueDebts = unpaidDebts.filter(t => !t.dueDate || new Date(t.dueDate) >= now)
  const totalDebt = unpaidDebts.reduce((s, t) => s + t.amount, 0)
  const totalCredits = credits.reduce((s, t) => s + t.amount, 0)
  const overdueAmount = overdueDebts.reduce((s, t) => s + t.amount, 0)

  const markPaid = async (id: string) => {
    await fetch(`/api/transactions/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isPaid: true })
    })
    setTransactions(prev => prev.map(t => t.id === id ? { ...t, isPaid: true } : t))
  }

  const runAI = async () => {
    setAnalyzing(true)
    const res = await fetch('/api/ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'debt' })
    })
    const data = await res.json()
    setAiInsight(data.analysis || '')
    setAnalyzing(false)
  }

  const getDaysUntil = (date: string) => {
    const days = Math.round((new Date(date).getTime() - now.getTime()) / 86400000)
    if (days < 0) return `${Math.abs(days)} days overdue`
    if (days === 0) return 'Due today'
    return `Due in ${days} days`
  }

  if (loading) return <Loading />

  const DebtCard = ({ t }: { t: Transaction }) => {
    const overdue = t.dueDate && new Date(t.dueDate) < now && !t.isPaid
    const daysText = t.dueDate ? getDaysUntil(t.dueDate) : null
    return (
      <div style={{
        padding: '1rem', borderBottom: '1px solid var(--nx-border)',
        display: 'flex', gap: 12, alignItems: 'flex-start',
        background: overdue ? 'rgba(244,63,94,0.03)' : 'transparent',
      }}>
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            <span style={{ fontSize: 13, fontWeight: 600 }}>{t.description}</span>
            {t.isPaid && <span style={{ background: 'var(--nx-green-dim)', color: 'var(--nx-green)', fontSize: 10, padding: '1px 7px', borderRadius: 20, fontWeight: 700 }}>PAID</span>}
            {overdue && <span style={{ background: 'var(--nx-red-dim)', color: 'var(--nx-red)', fontSize: 10, padding: '1px 7px', borderRadius: 20, fontWeight: 700 }}>OVERDUE</span>}
          </div>
          <div style={{ fontSize: 12, color: 'var(--nx-text2)' }}>
            {t.category}{t.counterparty ? ` · ${t.counterparty}` : ''}
          </div>
          {daysText && (
            <div style={{ fontSize: 11, color: overdue ? 'var(--nx-red)' : 'var(--nx-text3)', marginTop: 2, fontWeight: overdue ? 600 : 400 }}>
              {daysText} — {new Date(t.dueDate!).toLocaleDateString()}
            </div>
          )}
        </div>
        <div style={{ textAlign: 'right', flexShrink: 0 }}>
          <div className={`amount ${t.type === 'credit' ? 'blue' : overdue ? 'negative' : 'amber'}`} style={{ fontSize: 14 }}>
            {fmt(t.amount)}
          </div>
          {!t.isPaid && t.type === 'debt' && (
            <button onClick={() => markPaid(t.id)} className="btn btn-sm"
              style={{ marginTop: 6, fontSize: 11, color: 'var(--nx-green)', borderColor: 'var(--nx-green)' }}>
              ✓ Mark paid
            </button>
          )}
        </div>
      </div>
    )
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Debts & Credits</div>
          <div className="page-sub">Manage what you owe and what is owed to you</div>
        </div>
        <button className="btn btn-ai" onClick={runAI} disabled={analyzing}>
          {analyzing ? '✦ Analyzing...' : '✦ Debt Health Check'}
        </button>
      </div>

      {overdueDebts.length > 0 && (
        <div className="alert-bar danger" style={{ marginBottom: '1.25rem' }}>
          <span>⚠</span>
          <strong>{overdueDebts.length} overdue debt{overdueDebts.length > 1 ? 's' : ''}</strong>
          {' '}totalling {fmt(overdueAmount)} — action required immediately
        </div>
      )}

      <div className="metric-grid">
        {[
          { label: 'Total Owed', value: fmtShort(totalDebt), color: 'amber', sub: `${unpaidDebts.length} unpaid` },
          { label: 'Overdue', value: fmtShort(overdueAmount), color: 'red', sub: `${overdueDebts.length} debts` },
          { label: 'Total Credits', value: fmtShort(totalCredits), color: 'blue', sub: `${credits.length} receivable` },
          { label: 'Net Position', value: fmtShort(totalCredits - totalDebt), color: totalCredits >= totalDebt ? 'green' : 'red', sub: totalCredits >= totalDebt ? 'You are owed more' : 'You owe more' },
        ].map(m => (
          <div key={m.label} className={`metric-card ${m.color}`}>
            <div className="metric-label">{m.label}</div>
            <div className={`metric-value ${m.color}`}>TZS {m.value}</div>
            <div className="metric-sub">{m.sub}</div>
          </div>
        ))}
      </div>

      {aiInsight && (
        <div className="card" style={{ marginBottom: '1.25rem', borderColor: 'var(--nx-amber)' }}>
          <div className="card-header" style={{ background: 'var(--nx-amber-dim)' }}>
            <h3 style={{ color: 'var(--nx-amber)' }}>✦ Debt Health Analysis</h3>
          </div>
          <div className="card-body">
            <div className="ai-response" dangerouslySetInnerHTML={{
              __html: aiInsight
                .replace(/### (.*)/g, '<h3>$1</h3>')
                .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
                .replace(/\n/g, '<br/>')
            }} />
          </div>
        </div>
      )}

      <div className="tab-bar">
        <div className={`tab ${activeTab === 'debts' ? 'active' : ''}`} onClick={() => setActiveTab('debts')}>
          Debts ({unpaidDebts.length} unpaid)
        </div>
        <div className={`tab ${activeTab === 'credits' ? 'active' : ''}`} onClick={() => setActiveTab('credits')}>
          Credits / Receivables ({credits.length})
        </div>
      </div>

      {activeTab === 'debts' && (
        <div className="two-col" style={{ alignItems: 'start' }}>
          <div className="card">
            <div className="card-header">
              <h3 style={{ color: 'var(--nx-red)' }}>⚠ Overdue ({overdueDebts.length})</h3>
              <span className="amount negative">{fmt(overdueAmount)}</span>
            </div>
            {overdueDebts.length === 0
              ? <div style={{ textAlign: 'center', color: 'var(--nx-text3)', padding: '2rem', fontSize: 13 }}>No overdue debts ✓</div>
              : overdueDebts.map(t => <DebtCard key={t.id} t={t} />)
            }
          </div>
          <div className="card">
            <div className="card-header">
              <h3>Upcoming Debts ({dueDebts.length})</h3>
              <span className="amount amber">{fmt(dueDebts.reduce((s, t) => s + t.amount, 0))}</span>
            </div>
            {dueDebts.length === 0
              ? <div style={{ textAlign: 'center', color: 'var(--nx-text3)', padding: '2rem', fontSize: 13 }}>No upcoming debts</div>
              : dueDebts.map(t => <DebtCard key={t.id} t={t} />)
            }
            {paidDebts.length > 0 && (
              <>
                <div style={{ padding: '8px 1rem', background: 'var(--nx-surface2)', fontSize: 11, color: 'var(--nx-text3)', fontWeight: 700, textTransform: 'uppercase' }}>
                  Paid ({paidDebts.length})
                </div>
                {paidDebts.map(t => <DebtCard key={t.id} t={t} />)}
              </>
            )}
          </div>
        </div>
      )}

      {activeTab === 'credits' && (
        <div className="card">
          <div className="card-header">
            <h3>Credits & Receivables</h3>
            <span className="amount blue">{fmt(totalCredits)}</span>
          </div>
          {credits.length === 0
            ? <div style={{ textAlign: 'center', color: 'var(--nx-text3)', padding: '2rem', fontSize: 13 }}>No credits recorded</div>
            : credits.map(t => <DebtCard key={t.id} t={t} />)
          }
        </div>
      )}
    </div>
  )
}