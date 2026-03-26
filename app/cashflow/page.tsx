'use client'
// =============================================================================
// CSS GLOBALS NOTE — globals.css already handles all base styles via CSS vars.
// All .card, .btn, .metric-card, .data-table, .form-group, .badge, .alert-bar,
// .page-header, .tab-bar classes are restyled for light-mode in globals.css.
// No additional CSS additions required for this page.
// =============================================================================
import { useEffect, useState } from 'react'
import Loading from '@/components/Loading'
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from 'recharts'

const fmt = (n: number) => 'TZS ' + Math.round(n).toLocaleString()
const fmtShort = (n: number) => {
  if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M'
  if (n >= 1000) return (n / 1000).toFixed(0) + 'K'
  return Math.round(n).toString()
}

interface Transaction {
  type: string
  amount: number
  date: string
  category: string
  description: string
}

export default function CashflowPage() {
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [loading, setLoading] = useState(true)
  const [aiInsight, setAiInsight] = useState('')
  const [analyzing, setAnalyzing] = useState(false)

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

  const sales = transactions.filter(t => t.type === 'sale').reduce((s, t) => s + t.amount, 0)
  const credits = transactions.filter(t => t.type === 'credit').reduce((s, t) => s + t.amount, 0)
  const expenses = transactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0)
  const debts = transactions.filter(t => t.type === 'debt').reduce((s, t) => s + t.amount, 0)
  const netFlow = sales + credits - expenses
  const operatingFlow = sales - expenses

  const weeklyData = Array.from({ length: 6 }, (_, i) => {
    const weekLabel = i === 5 ? 'This Wk' : `Wk -${5 - i}`
    const weekTx = transactions.filter(t => {
      const d = new Date(t.date)
      const now = new Date()
      const weekAgo = new Date(now.getTime() - (5 - i) * 7 * 86400000)
      const nextWeek = new Date(now.getTime() - (4 - i) * 7 * 86400000)
      return d >= weekAgo && d < nextWeek
    })
    return {
      week: weekLabel,
      inflow: weekTx.filter(t => t.type === 'sale' || t.type === 'credit').reduce((s, t) => s + t.amount, 0),
      outflow: weekTx.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0),
    }
  })

  const expCat = transactions
    .filter(t => t.type === 'expense')
    .reduce((acc, t) => { acc[t.category] = (acc[t.category] || 0) + t.amount; return acc }, {} as Record<string, number>)

  const expData = Object.entries(expCat).sort((a, b) => b[1] - a[1]).map(([name, value]) => ({ name, value }))

  const runAI = async () => {
    setAnalyzing(true)
    const res = await fetch('/api/ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'cashflow' })
    })
    const data = await res.json()
    setAiInsight(data.analysis || '')
    setAnalyzing(false)
  }

  if (loading) return <Loading />

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Cash Flow</div>
          <div className="page-sub">Track money moving in and out of your business</div>
        </div>
        <button className="btn btn-ai" onClick={runAI} disabled={analyzing}>
          {analyzing ? '✦ Analyzing...' : '✦ AI Cash Flow Analysis'}
        </button>
      </div>

      <div className="metric-grid">
        {[
          { label: 'Total Inflow', value: fmtShort(sales + credits), color: 'green', sub: 'Sales + credits' },
          { label: 'Total Outflow', value: fmtShort(expenses), color: 'red', sub: 'All expenses' },
          { label: 'Net Cash Flow', value: fmtShort(netFlow), color: netFlow >= 0 ? 'blue' : 'red', sub: netFlow >= 0 ? 'Positive flow' : 'Deficit' },
          { label: 'Operating CF', value: fmtShort(operatingFlow), color: operatingFlow >= 0 ? 'green' : 'red', sub: 'Sales minus expenses' },
        ].map(m => (
          <div key={m.label} className={`metric-card ${m.color}`}>
            <div className="metric-label">{m.label}</div>
            <div className={`metric-value ${m.color}`}>TZS {m.value}</div>
            <div className="metric-sub">{m.sub}</div>
          </div>
        ))}
      </div>

      {aiInsight && (
        <div className="card" style={{ marginBottom: '1.25rem', borderColor: 'var(--nx-accent)' }}>
          <div className="card-header" style={{ background: 'var(--nx-accent-dim)' }}>
            <h3 style={{ color: 'var(--nx-accent)' }}>✦ AI Cash Flow Analysis</h3>
            <span style={{ fontSize: 11, color: 'var(--nx-accent)', fontFamily: 'var(--nx-mono)' }}>Based on your real data</span>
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

      <div className="two-col" style={{ marginBottom: '1.25rem' }}>
        <div className="card">
          <div className="card-header"><h3>Weekly Inflow vs Outflow</h3></div>
          <div className="card-body" style={{ paddingTop: 8 }}>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={weeklyData} barSize={16} barGap={4}>
                <XAxis dataKey="week" tick={{ fontSize: 11, fill: 'var(--nx-text3)' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: 'var(--nx-text3)' }} axisLine={false} tickLine={false} tickFormatter={v => fmtShort(v)} width={45} />
                <Tooltip formatter={(v: number) => [fmt(v)]} contentStyle={{ fontSize: 12, background: 'var(--nx-surface)', border: '1px solid var(--nx-border)', borderRadius: 8, color: 'var(--nx-text)' }} />
                <Legend iconSize={8} iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="inflow" fill="#6C63FF" name="Inflow" radius={[3, 3, 0, 0]} />
                <Bar dataKey="outflow" fill="#F43F5E" name="Outflow" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <div className="card-header"><h3>Expense Breakdown</h3></div>
          <div className="card-body">
            {expData.length > 0 ? expData.map((e, i) => (
              <div key={e.name} style={{ marginBottom: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <span style={{ fontSize: 12 }}>{e.name}</span>
                  <span style={{ fontSize: 12, fontFamily: 'var(--nx-mono)', color: 'var(--nx-red)' }}>{fmtShort(e.value)}</span>
                </div>
                <div className="stock-bar">
                  <div className="stock-bar-fill" style={{ width: `${(e.value / expData[0].value) * 100}%`, background: `hsl(${220 + i * 25}, 70%, ${40 + i * 5}%)` }} />
                </div>
              </div>
            )) : (
              <div style={{ textAlign: 'center', color: 'var(--nx-text3)', padding: '2rem', fontSize: 13 }}>No expenses logged yet</div>
            )}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header"><h3>Cash Flow Statement</h3></div>
        <div className="card-body">
          <table className="data-table">
            <tbody>
              <tr><td style={{ fontWeight: 600, color: 'var(--nx-text3)', fontSize: 11, textTransform: 'uppercase', paddingTop: '1rem' }} colSpan={2}>Operating Activities</td></tr>
              <tr><td>Revenue from Sales</td><td style={{ textAlign: 'right' }} className="amount positive">+{fmt(sales)}</td></tr>
              <tr><td>Total Operating Expenses</td><td style={{ textAlign: 'right' }} className="amount negative">-{fmt(expenses)}</td></tr>
              <tr style={{ borderTop: '1px solid var(--nx-border)' }}>
                <td style={{ fontWeight: 600 }}>Net Operating Cash Flow</td>
                <td style={{ textAlign: 'right' }} className={`amount ${operatingFlow >= 0 ? 'positive' : 'negative'}`}>
                  {operatingFlow >= 0 ? '+' : ''}{fmt(operatingFlow)}
                </td>
              </tr>
              <tr><td style={{ fontWeight: 600, color: 'var(--nx-text3)', fontSize: 11, textTransform: 'uppercase', paddingTop: '1rem' }} colSpan={2}>Financing Activities</td></tr>
              <tr><td>Credits & Advances Received</td><td style={{ textAlign: 'right' }} className="amount positive">+{fmt(credits)}</td></tr>
              <tr><td>Debt Obligations</td><td style={{ textAlign: 'right' }} className="amount amber">-{fmt(debts)}</td></tr>
              <tr style={{ borderTop: '2px solid var(--nx-border)' }}>
                <td style={{ fontWeight: 700, fontSize: 14 }}>Net Cash Position</td>
                <td style={{ textAlign: 'right', fontFamily: 'var(--nx-mono)', fontWeight: 700, fontSize: 15, color: netFlow >= 0 ? 'var(--nx-green)' : 'var(--nx-red)' }}>
                  {netFlow >= 0 ? '+' : ''}{fmt(netFlow)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}