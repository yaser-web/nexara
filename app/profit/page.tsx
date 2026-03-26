'use client'
// =============================================================================
// CSS GLOBALS NOTE — globals.css already handles all base styles via CSS vars.
// All .card, .btn, .metric-card, .data-table, .form-group, .badge, .alert-bar,
// .page-header, .tab-bar classes are restyled for light-mode in globals.css.
// No additional CSS additions required for this page.
// =============================================================================
import { useEffect, useState } from 'react'

const fmt = (n: number) => 'TZS ' + Math.round(n).toLocaleString()
const fmtShort = (n: number) => {
  if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M'
  if (n >= 1000) return (n / 1000).toFixed(0) + 'K'
  return Math.round(n).toString()
}

interface ProductProfit {
  id: string
  name: string
  sku?: string
  category: string
  costPrice: number
  sellPrice: number
  quantity: number
  unit: string
  unitMargin: number
  marginPct: number
  totalUnitsSold: number
  totalRevenue: number
  totalCost: number
  totalProfit: number
  stockValue: number
  retailValue: number
  potentialProfit: number
}

export default function ProfitPage() {
  const [products, setProducts] = useState<ProductProfit[]>([])
  const [loading, setLoading] = useState(true)
  const [sortBy, setSortBy] = useState<'totalProfit' | 'marginPct' | 'totalRevenue' | 'unitMargin'>('totalProfit')
  const [catFilter, setCatFilter] = useState('all')
  const [search, setSearch] = useState('')

  useEffect(() => {
    const load = async () => {
      const [invData, txData] = await Promise.all([
        fetch('/api/inventory').then(r => r.json()).catch(() => ({ items: [] })),
        fetch('/api/transactions').then(r => r.json()).catch(() => ({ transactions: [] })),
      ])

      const items = invData.items || []
      const transactions = txData.transactions || []

      // Calculate profit per product using inventory data + movements
      const productProfits: ProductProfit[] = items.map((item: {
        id: string; name: string; sku?: string; category: string;
        costPrice: number; sellPrice: number; quantity: number; unit: string;
        movements: Array<{ type: string; quantity: number; reason?: string }>
      }) => {
        const unitMargin = item.sellPrice - item.costPrice
        const marginPct = item.costPrice > 0 ? (unitMargin / item.costPrice) * 100 : 0

        // Count units sold from movements
        const soldMovements = (item.movements || []).filter((m: { type: string; reason?: string }) =>
          m.type === 'out' && (m.reason === 'sale' || m.reason === 'transfer')
        )
        const totalUnitsSold = soldMovements.reduce((s: number, m: { quantity: number }) => s + m.quantity, 0)
        const totalRevenue = totalUnitsSold * item.sellPrice
        const totalCost = totalUnitsSold * item.costPrice
        const totalProfit = totalRevenue - totalCost
        const stockValue = item.quantity * item.costPrice
        const retailValue = item.quantity * item.sellPrice
        const potentialProfit = retailValue - stockValue

        return {
          id: item.id,
          name: item.name,
          sku: item.sku,
          category: item.category,
          costPrice: item.costPrice,
          sellPrice: item.sellPrice,
          quantity: item.quantity,
          unit: item.unit,
          unitMargin,
          marginPct,
          totalUnitsSold,
          totalRevenue,
          totalCost,
          totalProfit,
          stockValue,
          retailValue,
          potentialProfit,
        }
      })

      setProducts(productProfits)
      setLoading(false)
    }
    load()
  }, [])

  const categories = ['all', ...Array.from(new Set(products.map(p => p.category))).sort()]

  const filtered = products
    .filter(p => {
      const matchSearch = p.name.toLowerCase().includes(search.toLowerCase()) || (p.sku || '').toLowerCase().includes(search.toLowerCase())
      const matchCat = catFilter === 'all' || p.category === catFilter
      return matchSearch && matchCat
    })
    .sort((a, b) => b[sortBy] - a[sortBy])

  const totalProfit = filtered.reduce((s, p) => s + p.totalProfit, 0)
  const totalRevenue = filtered.reduce((s, p) => s + p.totalRevenue, 0)
  const totalPotential = filtered.reduce((s, p) => s + p.potentialProfit, 0)
  const avgMargin = filtered.length > 0 ? filtered.reduce((s, p) => s + p.marginPct, 0) / filtered.length : 0

  if (loading) return <div style={{ padding: '2rem', color: 'var(--nx-text2)' }}>Loading...</div>

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Profit per Product</div>
          <div className="page-sub">See exactly which products make you the most money</div>
        </div>
        <a href="/inventory" className="btn">Manage Inventory</a>
      </div>

      <div className="metric-grid">
        {[
          { label: 'Total Profit Realised', value: 'TZS ' + fmtShort(totalProfit), color: totalProfit >= 0 ? 'green' : 'red', sub: 'From all sales' },
          { label: 'Total Revenue', value: 'TZS ' + fmtShort(totalRevenue), color: 'blue', sub: 'Gross sales' },
          { label: 'Avg Margin', value: avgMargin.toFixed(1) + '%', color: avgMargin > 30 ? 'green' : avgMargin > 15 ? 'amber' : 'red', sub: 'Across all products' },
          { label: 'Potential Profit', value: 'TZS ' + fmtShort(totalPotential), color: 'purple', sub: 'If all stock sells today' },
        ].map(m => (
          <div key={m.label} className={`metric-card ${m.color}`}>
            <div className="metric-label">{m.label}</div>
            <div className={`metric-value ${m.color}`}>{m.value}</div>
            <div className="metric-sub">{m.sub}</div>
          </div>
        ))}
      </div>

      <div className="card">
        <div className="card-header">
          <h3>Product Profit Ranking</h3>
          <div style={{ display: 'flex', gap: 8 }}>
            <input type="text" placeholder="Search..." value={search} onChange={e => setSearch(e.target.value)} style={{ width: 160, padding: '5px 10px', fontSize: 12 }} />
            <select value={catFilter} onChange={e => setCatFilter(e.target.value)} style={{ fontSize: 12, padding: '5px 8px' }}>
              {categories.map(c => <option key={c} value={c}>{c === 'all' ? 'All Categories' : c}</option>)}
            </select>
            <select value={sortBy} onChange={e => setSortBy(e.target.value as typeof sortBy)} style={{ fontSize: 12, padding: '5px 8px' }}>
              <option value="totalProfit">Sort: Total Profit</option>
              <option value="marginPct">Sort: Margin %</option>
              <option value="totalRevenue">Sort: Revenue</option>
              <option value="unitMargin">Sort: Unit Margin</option>
            </select>
          </div>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table className="data-table" style={{ minWidth: 860 }}>
            <thead>
              <tr>
                <th>#</th>
                <th>Product</th>
                <th>Category</th>
                <th style={{ textAlign: 'right' }}>Cost</th>
                <th style={{ textAlign: 'right' }}>Price</th>
                <th style={{ textAlign: 'right' }}>Margin</th>
                <th style={{ textAlign: 'right' }}>Units Sold</th>
                <th style={{ textAlign: 'right' }}>Revenue</th>
                <th style={{ textAlign: 'right' }}>Profit Made</th>
                <th style={{ textAlign: 'right' }}>Potential</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p, idx) => {
                const marginColor = p.marginPct > 30 ? 'var(--nx-green)' : p.marginPct > 15 ? 'var(--nx-amber)' : 'var(--nx-red)'
                const maxProfit = filtered[0]?.totalProfit || 1
                const barWidth = Math.max(4, (p.totalProfit / Math.max(maxProfit, 1)) * 100)
                return (
                  <tr key={p.id}>
                    <td style={{ fontSize: 12, color: 'var(--nx-text3)', fontWeight: 700 }}>#{idx + 1}</td>
                    <td>
                      <div style={{ fontWeight: 600, fontSize: 13 }}>{p.name}</div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
                        <div style={{ height: 4, width: 80, background: 'var(--nx-surface3)', borderRadius: 2, overflow: 'hidden' }}>
                          <div style={{ height: '100%', width: `${barWidth}%`, background: p.totalProfit > 0 ? 'var(--nx-green)' : 'var(--nx-red)', borderRadius: 2 }} />
                        </div>
                        {p.sku && <span style={{ fontSize: 10, fontFamily: 'var(--nx-mono)', color: 'var(--nx-text3)' }}>{p.sku}</span>}
                      </div>
                    </td>
                    <td style={{ fontSize: 11, color: 'var(--nx-text3)' }}>{p.category}</td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--nx-mono)', fontSize: 12, color: 'var(--nx-text3)' }}>{fmtShort(p.costPrice)}</td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--nx-mono)', fontSize: 12 }}>{fmtShort(p.sellPrice)}</td>
                    <td style={{ textAlign: 'right' }}>
                      <span style={{ fontSize: 12, fontWeight: 800, color: marginColor }}>{p.marginPct.toFixed(1)}%</span>
                      <div style={{ fontSize: 10, color: 'var(--nx-text3)' }}>+{fmt(p.unitMargin)}/unit</div>
                    </td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--nx-mono)', fontSize: 12 }}>
                      {p.totalUnitsSold > 0 ? p.totalUnitsSold : <span style={{ color: 'var(--nx-text3)' }}>—</span>}
                      {p.totalUnitsSold > 0 && <div style={{ fontSize: 10, color: 'var(--nx-text3)' }}>{p.unit}</div>}
                    </td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--nx-mono)', fontSize: 12, color: 'var(--nx-blue)' }}>
                      {p.totalRevenue > 0 ? fmtShort(p.totalRevenue) : <span style={{ color: 'var(--nx-text3)' }}>—</span>}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <span style={{ fontFamily: 'var(--nx-mono)', fontSize: 13, fontWeight: 800, color: p.totalProfit > 0 ? 'var(--nx-green)' : p.totalProfit < 0 ? 'var(--nx-red)' : 'var(--nx-text3)' }}>
                        {p.totalProfit !== 0 ? fmtShort(p.totalProfit) : '—'}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--nx-mono)', fontSize: 12, color: 'var(--nx-accent)' }}>
                      {fmtShort(p.potentialProfit)}
                      <div style={{ fontSize: 10, color: 'var(--nx-text3)' }}>{p.quantity} in stock</div>
                    </td>
                  </tr>
                )
              })}
              {filtered.length === 0 && (
                <tr><td colSpan={10} style={{ textAlign: 'center', color: 'var(--nx-text3)', padding: '2rem' }}>No products found</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}