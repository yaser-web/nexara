'use client'
import { useEffect, useState } from 'react'
import Loading from '@/components/Loading'
import Link from 'next/link'

const fmt    = (n: number) => Math.round(n).toLocaleString()
const fmtTZS = (n: number) => {
  if (n >= 1_000_000) return 'TZS ' + (n / 1_000_000).toFixed(1) + 'M'
  if (n >= 1_000)     return 'TZS ' + (n / 1_000).toFixed(0) + 'K'
  return 'TZS ' + Math.round(n).toLocaleString()
}

interface Transaction {
  id: string; type: string; description: string
  amount: number; category: string; date: string; counterparty?: string
}
interface InventoryItem {
  id: string; name: string; quantity: number
  reorderLevel: number; category: string; sellPrice: number; costPrice: number
}

export default function Dashboard() {
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [inventory,    setInventory]    = useState<InventoryItem[]>([])
  const [loading,      setLoading]      = useState(true)

  useEffect(() => {
    Promise.all([
      fetch('/api/transactions').then(r => r.ok ? r.json() : { transactions: [] }).catch(() => ({ transactions: [] })),
      fetch('/api/inventory').then(r => r.ok ? r.json() : { items: [] }).catch(() => ({ items: [] })),
    ]).then(([txData, invData]) => {
      setTransactions(txData.transactions || [])
      setInventory(invData.items || [])
      setLoading(false)
    })
  }, [])

  const today    = new Date().toDateString()
  const now      = new Date()
  const sales    = transactions.filter(t => t.type === 'sale').reduce((s, t) => s + t.amount, 0)
  const expenses = transactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0)
  const debts    = transactions.filter(t => t.type === 'debt').reduce((s, t) => s + t.amount, 0)
  const profit   = sales - expenses
  const todaySales = transactions
    .filter(t => t.type === 'sale' && new Date(t.date).toDateString() === today)
    .reduce((s, t) => s + t.amount, 0)
  const monthSales = transactions
    .filter(t => { const d = new Date(t.date); return t.type === 'sale' && d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() })
    .reduce((s, t) => s + t.amount, 0)
  const prevMonthSales = transactions
    .filter(t => { const d = new Date(t.date); const p = new Date(now.getFullYear(), now.getMonth() - 1, 1); return t.type === 'sale' && d.getFullYear() === p.getFullYear() && d.getMonth() === p.getMonth() })
    .reduce((s, t) => s + t.amount, 0)
  const lowStock = inventory.filter(i => i.quantity <= i.reorderLevel)
  const recent   = transactions.slice(0, 6)
  const hasData  = transactions.length > 0

  if (loading) return <Loading />

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>

      {/* ── Page Header ───────────────────────────────────────────────────── */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-sub">{hasData ? 'Live data from your business records' : 'Welcome — start by logging your first transaction'}</p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Link href="/log" className="btn btn-primary" style={{ gap: 6 }}>
            <svg width="13" height="13" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><line x1="7" y1="1" x2="7" y2="13"/><line x1="1" y1="7" x2="13" y2="7"/></svg>
            Log Entry
          </Link>
          <Link href="/reports" className="btn btn-ai" style={{ gap: 6 }}>
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M8 1l1.5 3.5L13 6l-2.5 2.5.5 3.5L8 10.5 5 12l.5-3.5L3 6l3.5-1.5L8 1Z"/></svg>
            AI Analysis
          </Link>
        </div>
      </div>

      {/* ── Low Stock Alert ────────────────────────────────────────────────── */}
      {lowStock.length > 0 && (
        <div className="alert-bar warning" style={{ marginBottom: 0 }}>
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M8 2L1 14h14L8 2Z"/><line x1="8" y1="7" x2="8" y2="10"/></svg>
          <strong>{lowStock.length} item{lowStock.length > 1 ? 's' : ''} below reorder level:</strong>
          <span style={{ color: 'var(--nx-text2)' }}>{lowStock.slice(0, 3).map(i => i.name).join(', ')}{lowStock.length > 3 ? ` +${lowStock.length - 3} more` : ''}</span>
          <Link href="/inventory" style={{ marginLeft: 'auto', fontSize: 12, fontWeight: 700, color: 'var(--nx-amber)', textDecoration: 'none' }}>View →</Link>
        </div>
      )}

      {/* ── KPI Grid — 4 cards top row, 2 bottom ──────────────────────────── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14 }}>

        {/* TODAY'S SALES */}
        <div className="metric-card" style={{ borderTop: '3px solid #10B981' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <div className="nx-metric-badge" style={{ background: 'rgba(16,185,129,0.1)', width: 36, height: 36, borderRadius: 10 }}>
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="#10B981" strokeWidth="1.8" strokeLinecap="round"><path d="M2 10L6 6l3 3 5-5"/><polyline points="11,4 14,4 14,7"/></svg>
            </div>
            <span className="nx-metric-pct nx-metric-pct--green">↑ Today</span>
          </div>
          <div className="metric-label">TODAY'S SALES</div>
          <div className="metric-value green" style={{ fontSize: 20 }}>{fmtTZS(todaySales)}</div>
          <div className="metric-sub">vs. yesterday</div>
        </div>

        {/* MONTHLY REVENUE */}
        <div className="metric-card" style={{ borderTop: '3px solid #5B5FC7' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <div className="nx-metric-badge" style={{ background: 'rgba(91,95,199,0.1)', width: 36, height: 36, borderRadius: 10 }}>
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="#5B5FC7" strokeWidth="1.8" strokeLinecap="round"><rect x="1" y="3" width="14" height="11" rx="2"/><line x1="1" y1="7" x2="15" y2="7"/><line x1="5" y1="1" x2="5" y2="5"/><line x1="11" y1="1" x2="11" y2="5"/></svg>
            </div>
            <span className="nx-metric-pct nx-metric-pct--green">
              {prevMonthSales > 0 ? (monthSales >= prevMonthSales ? '↑' : '↓') + ' ' + Math.abs(Math.round((monthSales - prevMonthSales) / Math.max(prevMonthSales, 1) * 100)) + '%' : 'This month'}
            </span>
          </div>
          <div className="metric-label">MONTHLY REVENUE</div>
          <div className="metric-value purple" style={{ fontSize: 20 }}>{fmtTZS(monthSales)}</div>
          <div className="metric-sub">vs. {fmtTZS(prevMonthSales)} prev.</div>
        </div>

        {/* GROSS PROFIT */}
        <div className="metric-card" style={{ borderTop: `3px solid ${profit >= 0 ? '#10B981' : '#EF4444'}` }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <div className="nx-metric-badge" style={{ background: profit >= 0 ? 'rgba(16,185,129,0.1)' : 'rgba(239,68,68,0.1)', width: 36, height: 36, borderRadius: 10 }}>
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke={profit >= 0 ? '#10B981' : '#EF4444'} strokeWidth="1.8" strokeLinecap="round"><circle cx="8" cy="8" r="6"/><path d="M8 5v6M6 7h3.5a1.5 1.5 0 0 1 0 3H6"/></svg>
            </div>
            <span className="nx-metric-pct" style={{ background: profit >= 0 ? 'rgba(16,185,129,0.1)' : 'rgba(239,68,68,0.1)', color: profit >= 0 ? '#10B981' : '#EF4444' }}>
              {sales > 0 ? ((profit / sales) * 100).toFixed(1) + '%' : '—'}
            </span>
          </div>
          <div className="metric-label">GROSS PROFIT</div>
          <div className="metric-value" style={{ fontSize: 20, color: profit >= 0 ? '#10B981' : '#EF4444' }}>{fmtTZS(profit)}</div>
          <div className="metric-sub">Sales minus expenses</div>
        </div>

        {/* OUTSTANDING DEBT */}
        <div className="metric-card" style={{ borderTop: '3px solid #F59E0B' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <div className="nx-metric-badge" style={{ background: 'rgba(245,158,11,0.1)', width: 36, height: 36, borderRadius: 10 }}>
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="#F59E0B" strokeWidth="1.8" strokeLinecap="round"><path d="M9.5 1.5H3.5a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1v-8L9.5 1.5Z"/><path d="M9.5 1.5V5.5h4"/><line x1="5" y1="8.5" x2="11" y2="8.5"/></svg>
            </div>
            <span className="nx-metric-pct" style={{ background: 'rgba(245,158,11,0.1)', color: '#F59E0B' }}>Owed</span>
          </div>
          <div className="metric-label">OUTSTANDING</div>
          <div className="metric-value amber" style={{ fontSize: 20 }}>{fmtTZS(debts)}</div>
          <div className="metric-sub">Total debt recorded</div>
        </div>

      </div>

      {/* ── Secondary row — 2 wider stats ─────────────────────────────────── */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>

        {/* Total Sales */}
        <div className="card card-body" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 20px' }}>
          <div>
            <div className="metric-label">TOTAL SALES (ALL TIME)</div>
            <div className="metric-value green" style={{ fontSize: 22, marginTop: 4 }}>{fmtTZS(sales)}</div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div className="metric-label">TRANSACTIONS</div>
            <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--nx-text)', marginTop: 4, fontFamily: 'var(--nx-mono)' }}>{transactions.length}</div>
          </div>
        </div>

        {/* Low Stock */}
        <div className="card card-body" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 20px' }}>
          <div>
            <div className="metric-label">LOW STOCK ALERTS</div>
            <div className="metric-value" style={{ fontSize: 22, marginTop: 4, color: lowStock.length > 0 ? '#EF4444' : '#10B981' }}>{lowStock.length} Items</div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div className="metric-label">TOTAL INVENTORY</div>
            <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--nx-text)', marginTop: 4, fontFamily: 'var(--nx-mono)' }}>{inventory.length}</div>
          </div>
        </div>

      </div>

      {/* ── Bottom: Recent + Insights ──────────────────────────────────────── */}
      <div className="two-col" style={{ alignItems: 'start' }}>

        {/* Recent Transactions */}
        <div className="card">
          <div className="card-header">
            <h3 style={{ fontSize: 13, fontWeight: 700, color: 'var(--nx-text)' }}>Recent Transactions</h3>
            <Link href="/log" style={{ fontSize: 12, fontWeight: 600, color: 'var(--nx-accent)', textDecoration: 'none' }}>View all →</Link>
          </div>
          {hasData ? (
            <div style={{ overflowX: 'auto' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Type</th>
                    <th>Description</th>
                    <th>Date</th>
                    <th style={{ textAlign: 'right' }}>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {recent.map(t => (
                    <tr key={t.id}>
                      <td><span className={`badge-${t.type}`}>{t.type}</span></td>
                      <td>
                        <div style={{ fontSize: 13, fontWeight: 500 }}>{t.description}</div>
                        {t.counterparty && <div style={{ fontSize: 11, color: 'var(--nx-text3)' }}>{t.counterparty}</div>}
                      </td>
                      <td style={{ fontSize: 12, color: 'var(--nx-text3)', whiteSpace: 'nowrap' }}>
                        {new Date(t.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <span className={`amount ${t.type === 'sale' || t.type === 'credit' ? 'positive' : t.type === 'debt' ? 'amber' : 'negative'}`}>
                          {t.type === 'sale' || t.type === 'credit' ? '+' : '-'}{fmtTZS(t.amount)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div style={{ padding: '2.5rem 1.5rem', textAlign: 'center' }}>
              <div style={{ fontSize: 32, marginBottom: 12 }}>📊</div>
              <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--nx-text)', marginBottom: 6 }}>No transactions yet</div>
              <div style={{ fontSize: 13, color: 'var(--nx-text3)', marginBottom: 16, lineHeight: 1.6 }}>
                Your sales, expenses, and cash flow will appear here after you log your first entry.
              </div>
              <Link href="/log" className="btn btn-primary" style={{ display: 'inline-flex' }}>Log First Entry</Link>
            </div>
          )}
        </div>

        {/* Smart Insights */}
        <div className="card" style={{ background: 'linear-gradient(145deg, #1a1b4b 0%, #0F1029 100%)', border: '1px solid rgba(91,95,199,0.2)' }}>
          <div className="card-header" style={{ borderBottomColor: 'rgba(255,255,255,0.08)', background: 'transparent' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ width: 30, height: 30, borderRadius: 8, background: 'var(--nx-gradient)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="white" strokeWidth="1.8" strokeLinecap="round"><path d="M8 1l1.5 3.5L13 6l-2.5 2.5.5 3.5L8 10.5 5 12l.5-3.5L3 6l3.5-1.5L8 1Z"/></svg>
              </div>
              <div>
                <div style={{ fontSize: 9, fontWeight: 700, color: 'rgba(255,255,255,0.4)', textTransform: 'uppercase', letterSpacing: '0.1em' }}>AI-POWERED</div>
                <div style={{ fontSize: 13, fontWeight: 700, color: 'white' }}>Smart Insights</div>
              </div>
            </div>
          </div>
          <div style={{ padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: 12 }}>
            {hasData ? (
              <>
                <InsightItem text={`Gross profit margin is ${sales > 0 ? ((profit / sales) * 100).toFixed(1) : 0}% — ${profit >= 0 ? 'healthy for your sector.' : 'expenses are exceeding sales.'}`} />
                <InsightItem text={lowStock.length > 0 ? `${lowStock.length} item${lowStock.length > 1 ? 's' : ''} need restocking. Low inventory leads to missed sales.` : 'Stock levels look healthy. Keep monitoring reorder points.'} />
                <InsightItem text={`Monthly revenue: ${fmtTZS(monthSales)}. ${monthSales >= prevMonthSales ? 'Up from last month — strong growth.' : 'Consider promotions to boost performance.'}`} />
              </>
            ) : (
              <>
                <InsightItem text="Log 3+ transactions to unlock AI-powered profit analysis and trend forecasting." />
                <InsightItem text="Add inventory items and set reorder points to get low stock alerts before they cost you sales." />
                <InsightItem text="Connect customers and suppliers to get cash flow forecasting and outstanding dues alerts." />
              </>
            )}
          </div>
          <div style={{ padding: '0 1.25rem 1.25rem' }}>
            <Link href="/reports" className="btn btn-ai" style={{ width: '100%', justifyContent: 'center' }}>
              Full AI Analysis →
            </Link>
          </div>
        </div>

      </div>

      {/* ── Get Started checklist (no data only) ──────────────────────────── */}
      {!hasData && (
        <div className="card card-body" style={{ background: 'var(--nx-accent-dim)', border: '1px solid rgba(91,95,199,0.15)' }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--nx-accent)', marginBottom: 12 }}>Get started with Nexara</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
            {[
              { n: 1, label: 'Log first transaction', href: '/log', icon: '📝' },
              { n: 2, label: 'Add a product',         href: '/inventory', icon: '📦' },
              { n: 3, label: 'Add a customer',        href: '/customers', icon: '👤' },
            ].map(s => (
              <Link key={s.n} href={s.href} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', background: 'var(--nx-surface)', borderRadius: 10, border: '1px solid var(--nx-border)', textDecoration: 'none', transition: 'all 0.12s' }}>
                <span style={{ fontSize: 18 }}>{s.icon}</span>
                <div>
                  <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--nx-accent)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Step {s.n}</div>
                  <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--nx-text)' }}>{s.label}</div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

    </div>
  )
}

function InsightItem({ text }: { text: string }) {
  return (
    <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
      <div style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--nx-accent)', flexShrink: 0, marginTop: 5 }} />
      <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.7)', lineHeight: 1.6 }} dangerouslySetInnerHTML={{ __html: text.replace(/\*\*(.*?)\*\*/g, '<strong style="color:white">$1</strong>') }} />
    </div>
  )
}