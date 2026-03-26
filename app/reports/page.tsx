'use client'
import { useState, useEffect } from 'react'
import Loading from '@/components/Loading'

const REPORTS = [
  { type: 'pl',        icon: '≡', title: 'Profit & Loss Report',   desc: 'Full P&L with revenue breakdown, gross profit, net margin, month-over-month comparison', color: 'var(--nx-green)',  bg: 'var(--nx-green-dim)' },
  { type: 'cashflow',  icon: '⇌', title: 'Cash Flow Analysis',     desc: 'Inflows vs outflows, liquidity assessment, sustainability forecast',                      color: 'var(--nx-blue)',   bg: 'var(--nx-blue-dim)' },
  { type: 'debt',      icon: '◯', title: 'Debt Health Check',       desc: 'Debt-to-income ratio, overdue analysis, prioritized repayment plan',                      color: 'var(--nx-amber)',  bg: 'var(--nx-amber-dim)' },
  { type: 'sales',     icon: '↑', title: 'Sales Performance',       desc: 'Best performers, growth trends, customer analysis, revenue drivers',                      color: 'var(--nx-green)',  bg: 'var(--nx-green-dim)' },
  { type: 'expense',   icon: '↓', title: 'Expense Audit',           desc: 'Spending inefficiencies, cost center analysis, reduction opportunities',                   color: 'var(--nx-red)',    bg: 'var(--nx-red-dim)' },
  { type: 'health',   icon: '★', title: 'Business Health Score',    desc: 'Overall AI score out of 100 — profitability, liquidity, growth, top actions',             color: 'var(--nx-accent)', bg: 'var(--nx-accent-dim)' },
  { type: 'inventory', icon: '▤', title: 'Inventory Analysis',      desc: 'Stock efficiency, slow movers, overstocked items, restocking priorities',                  color: 'var(--nx-amber)',  bg: 'var(--nx-amber-dim)' },
  { type: 'forecast',  icon: '◆', title: 'Business Forecast',       desc: 'Next month revenue, expense and profit projections based on current trends',               color: 'var(--nx-blue)',   bg: 'var(--nx-blue-dim)' },
]

interface Report {
  id: string
  type: string
  content: string
  period?: string
  createdAt: string
}

export default function ReportsPage() {
  const [activeReport, setActiveReport] = useState<Report | null>(null)
  const [savedReports, setSavedReports] = useState<Report[]>([])
  const [generating, setGenerating] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [customPrompt, setCustomPrompt] = useState('')
  const [activeTab, setActiveTab] = useState<'generate' | 'history' | 'custom'>('generate')

  useEffect(() => {
    fetch('/api/ai')
      .then(r => r.json()).catch(() => ({ reports: [] }))
      .then(d => { setSavedReports(d.reports || []); setLoading(false) })
  }, [])

  const generate = async (type: string, custom?: string) => {
    setGenerating(type)
    const res = await fetch('/api/ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(custom ? { customPrompt: custom } : { type })
    })
    const data = await res.json().catch(() => ({}))
    if (data.analysis) {
      const report: Report = { id: Date.now().toString(), type, content: data.analysis, period: 'Current month', createdAt: new Date().toISOString() }
      setActiveReport(report)
      setSavedReports(prev => [report, ...prev])
    }
    setGenerating(null)
  }

  const typeLabel: Record<string, string> = {
    pl: 'P&L Report', cashflow: 'Cash Flow', debt: 'Debt Check', sales: 'Sales',
    expense: 'Expenses', health: 'Health Score', inventory: 'Inventory', forecast: 'Forecast', custom: 'Custom'
  }

  if (loading) return <Loading />

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">AI Reports</div>
          <div className="page-sub">Deep financial analysis powered by Claude — all based on your real logged data</div>
        </div>
      </div>

      <div className="tab-bar">
        {[['generate', 'Generate Report'], ['custom', 'Custom Question'], ['history', 'Report History']].map(([k, v]) => (
          <div key={k} className={`tab ${activeTab === k ? 'active' : ''}`} onClick={() => setActiveTab(k as 'generate' | 'history' | 'custom')}>{v}</div>
        ))}
      </div>

      {activeTab === 'generate' && !activeReport && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 12 }}>
          {REPORTS.map(r => (
            <div key={r.type} className="card" style={{ cursor: generating ? 'wait' : 'pointer', transition: 'transform 0.12s' }}
              onClick={() => !generating && generate(r.type)}
              onMouseEnter={e => { (e.currentTarget as HTMLElement).style.transform = 'translateY(-2px)' }}
              onMouseLeave={e => { (e.currentTarget as HTMLElement).style.transform = 'none' }}>
              <div className="card-body">
                <div style={{ width: 36, height: 36, borderRadius: 'var(--radius-md)', background: r.bg, color: r.color, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, marginBottom: 12 }}>
                  {generating === r.type ? <div className="spinner" style={{ width: 16, height: 16 }} /> : r.icon}
                </div>
                <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>{r.title}</div>
                <div style={{ fontSize: 12, color: 'var(--nx-text2)', lineHeight: 1.5 }}>{r.desc}</div>
                <div style={{ marginTop: 14, fontSize: 12, color: r.color, fontWeight: 600 }}>
                  {generating === r.type ? 'Generating...' : 'Generate ↗'}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {(activeTab === 'generate' || activeTab === 'history') && activeReport && (
        <div>
          <div style={{ display: 'flex', gap: 8, marginBottom: '1.25rem' }}>
            <button className="btn" onClick={() => setActiveReport(null)}>← Back to reports</button>
          </div>
          <div className="card">
            <div className="card-header" style={{ background: 'var(--nx-accent-dim)' }}>
              <div>
                <h3 style={{ color: 'var(--nx-accent)' }}>✦ {typeLabel[activeReport.type] || 'AI Report'}</h3>
                <div style={{ fontSize: 11, color: 'var(--nx-text3)', marginTop: 2 }}>
                  Generated {new Date(activeReport.createdAt).toLocaleString()}
                  {activeReport.period && ` · ${activeReport.period}`}
                </div>
              </div>
              <span style={{ fontSize: 10, fontWeight: 700, padding: '3px 10px', borderRadius: 20, background: 'var(--nx-accent)', color: 'white' }}>Real data only</span>
            </div>
            <div className="card-body">
              <div className="ai-response" dangerouslySetInnerHTML={{
                __html: activeReport.content
                  .replace(/### (.*)/g, '<h3>$1</h3>')
                  .replace(/#### (.*)/g, '<h4>$1</h4>')
                  .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
                  .replace(/\*(.*?)\*/g, '<em>$1</em>')
                  .replace(/^- (.*)/gm, '<li>$1</li>')
                  .replace(/(<li>.*<\/li>)/gs, '<ul>$1</ul>')
                  .replace(/\n\n/g, '</p><p>')
                  .replace(/\n/g, '<br/>')
              }} />
            </div>
          </div>
        </div>
      )}

      {activeTab === 'custom' && (
        <div className="card" style={{ maxWidth: 700 }}>
          <div className="card-header"><h3>Ask a Custom Business Question</h3></div>
          <div className="card-body">
            <div style={{ fontSize: 13, color: 'var(--nx-text2)', marginBottom: '1rem', lineHeight: 1.6 }}>
              Ask anything about your business. The AI has full access to all your real data.
            </div>
            <div className="form-group">
              <label className="form-label">Your Question</label>
              <textarea rows={4} placeholder="e.g. Should I expand my trading unit given current cash flow?" value={customPrompt} onChange={e => setCustomPrompt(e.target.value)} />
            </div>
            <button className="btn btn-ai" style={{ width: '100%', justifyContent: 'center', padding: 10 }}
              onClick={() => { generate('custom', customPrompt); setActiveTab('generate') }}
              disabled={!customPrompt.trim() || !!generating}>
              {generating ? '✦ Analyzing...' : '✦ Get AI Answer'}
            </button>
            <div style={{ marginTop: '1.5rem', borderTop: '1px solid var(--nx-border)', paddingTop: '1rem' }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--nx-text3)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 10 }}>Quick questions</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {[
                  'What is my profit margin this month?',
                  'Which debt should I pay off first?',
                  'How many days of cash runway do I have?',
                  'What are my top 3 revenue sources?',
                  'Is my inventory turnover healthy?',
                  'Should I be worried about my cash flow?'
                ].map(q => (
                  <button key={q} className="btn btn-sm" onClick={() => setCustomPrompt(q)} style={{ fontSize: 12 }}>{q}</button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'history' && !activeReport && (
        <div className="card">
          <div className="card-header">
            <h3>Report History</h3>
            <span style={{ fontSize: 12, color: 'var(--nx-text3)' }}>{savedReports.length} reports generated</span>
          </div>
          {savedReports.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--nx-text3)', fontSize: 13 }}>
              No reports yet. Go to Generate Report to create your first.
            </div>
          ) : (
            <table className="data-table">
              <thead>
                <tr><th>Type</th><th>Period</th><th>Generated</th><th></th></tr>
              </thead>
              <tbody>
                {savedReports.map(r => (
                  <tr key={r.id}>
                    <td><span style={{ fontSize: 13, fontWeight: 600 }}>{typeLabel[r.type] || r.type}</span></td>
                    <td style={{ fontSize: 12, color: 'var(--nx-text2)' }}>{r.period || '—'}</td>
                    <td style={{ fontSize: 12, color: 'var(--nx-text3)' }}>{new Date(r.createdAt).toLocaleString()}</td>
                    <td><button className="btn btn-sm" onClick={() => setActiveReport(r)}>View →</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  )
}