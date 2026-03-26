'use client'
import { useEffect, useState } from 'react'
import Loading from '@/components/Loading'

const fmt = (n: number) => 'TZS ' + Math.round(n).toLocaleString()
const fmtShort = (n: number) => {
  if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M'
  if (n >= 1000) return (n / 1000).toFixed(0) + 'K'
  return Math.round(n).toString()
}

interface SellingUnit {
  unit: string
  sellPrice: number
  conversionQty: number
  label: string
}

interface InventoryItem {
  id: string
  name: string
  sku?: string
  category: string
  costPrice: number
  sellPrice: number
  quantity: number
  reorderLevel: number
  unit: string
  sellingUnits: SellingUnit[]
  supplier?: string
  movements: Array<{ type: string; quantity: number; date: string; reason?: string }>
}

interface Category { id: string; name: string; abbreviation: string; color: string }
interface Unit { id: string; name: string }

export default function InventoryPage() {
  const [items, setItems] = useState<InventoryItem[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [units, setUnits] = useState<Unit[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'overview' | 'add' | 'movement' | 'forecast' | 'profit' | 'settings'>('overview')
  const [profitSort, setProfitSort] = useState<'totalProfit' | 'marginPct' | 'totalRevenue' | 'unitMargin'>('totalProfit')
  const [profitSearch, setProfitSearch] = useState('')
  const [selectedItem, setSelectedItem] = useState<InventoryItem | null>(null)
  const [movementForm, setMovementForm] = useState({ type: 'out', quantity: '', reason: 'sale', notes: '', unit: '' })
  const [aiInsight, setAiInsight] = useState('')
  const [analyzing, setAnalyzing] = useState(false)
  const [search, setSearch] = useState('')
  const [catFilter, setCatFilter] = useState('all')

  const [newItem, setNewItem] = useState({
    name: '', category: '', costPrice: '', sellPrice: '',
    quantity: '', reorderLevel: '10', unit: '', supplier: '', notes: '',
  })
  const [sellingUnits, setSellingUnits] = useState<SellingUnit[]>([])
  const [generatedSku, setGeneratedSku] = useState('')
  const [addingSellingUnit, setAddingSellingUnit] = useState(false)
  const [newSu, setNewSu] = useState({ unit: '', sellPrice: '', conversionQty: '', label: '' })

  const [newCatName, setNewCatName] = useState('')
  const [newCatColor, setNewCatColor] = useState('var(--nx-accent)')
  const [newUnitName, setNewUnitName] = useState('')
  const [savingCat, setSavingCat] = useState(false)
  const [savingUnit, setSavingUnit] = useState(false)

  const loadAll = async () => {
    try {
      const [itemsData, catData, unitData] = await Promise.all([
        fetch('/api/inventory').then(r => r.json()).catch(() => ({ items: [] })),
        fetch('/api/inventory/categories').then(r => r.json()).catch(() => ({ categories: [] })),
        fetch('/api/inventory/units').then(r => r.json()).catch(() => ({ units: [] })),
      ])
      setItems(itemsData.items || [])
      setCategories(catData.categories || [])
      setUnits(unitData.units || [])
      if (catData.categories?.length > 0 && !newItem.category) {
        setNewItem(f => ({ ...f, category: catData.categories[0].name }))
      }
      if (unitData.units?.length > 0 && !newItem.unit) {
        setNewItem(f => ({ ...f, unit: unitData.units[0].name }))
      }
    } catch {}
    setLoading(false)
  }

  useEffect(() => { loadAll() }, [])

  useEffect(() => {
    if (!newItem.name || !newItem.category) { setGeneratedSku(''); return }
    const cat = categories.find(c => c.name === newItem.category)
    if (!cat) { setGeneratedSku(''); return }
    const abbr = cat.abbreviation
    const count = items.filter(i => i.category === newItem.category).length
    const num = String(count + 1).padStart(3, '0')
    const nameInitials = newItem.name.trim().split(/\s+/).map(w => w[0]?.toUpperCase() || '').join('').slice(0, 3)
    setGeneratedSku(`${abbr}-${nameInitials}-${num}`)
  }, [newItem.name, newItem.category, categories, items])

  const addItem = async () => {
    if (!newItem.name || !newItem.costPrice || !newItem.sellPrice || !newItem.category || !newItem.unit) return
    const res = await fetch('/api/inventory', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: newItem.name, sku: generatedSku || undefined,
        category: newItem.category,
        costPrice: parseFloat(newItem.costPrice), sellPrice: parseFloat(newItem.sellPrice),
        quantity: parseInt(newItem.quantity) || 0, reorderLevel: parseInt(newItem.reorderLevel) || 10,
        unit: newItem.unit, supplier: newItem.supplier || undefined,
        notes: newItem.notes || undefined, sellingUnits,
      })
    })
    if (res.ok) {
      loadAll()
      setActiveTab('overview')
      setNewItem({ name: '', category: categories[0]?.name || '', costPrice: '', sellPrice: '', quantity: '', reorderLevel: '10', unit: units[0]?.name || '', supplier: '', notes: '' })
      setSellingUnits([])
      setGeneratedSku('')
    }
  }

  const addSellingUnit = () => {
    if (!newSu.unit || !newSu.sellPrice || !newSu.conversionQty) return
    const label = newSu.label || `${newSu.unit} (${newSu.conversionQty} ${newItem.unit || 'units'})`
    setSellingUnits(prev => [...prev, { unit: newSu.unit, sellPrice: parseFloat(newSu.sellPrice), conversionQty: parseFloat(newSu.conversionQty), label }])
    setNewSu({ unit: '', sellPrice: '', conversionQty: '', label: '' })
    setAddingSellingUnit(false)
  }

  const logMovement = async () => {
    if (!selectedItem || !movementForm.quantity) return
    const res = await fetch(`/api/inventory/${selectedItem.id}/movement`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: movementForm.type, quantity: parseInt(movementForm.quantity), reason: movementForm.reason, notes: movementForm.notes })
    })
    if (res.ok) {
      loadAll()
      setMovementForm({ type: 'out', quantity: '', reason: 'sale', notes: '', unit: '' })
      setSelectedItem(null)
      setActiveTab('overview')
    }
  }

  const runAI = async () => {
    setAnalyzing(true)
    const res = await fetch('/api/ai', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'inventory' }) })
    const data = await res.json()
    setAiInsight(data.analysis || '')
    setAnalyzing(false)
    setActiveTab('forecast')
  }

  const addCategory = async () => {
    if (!newCatName) return
    setSavingCat(true)
    await fetch('/api/inventory/categories', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: newCatName, color: newCatColor }) })
    setNewCatName('')
    loadAll()
    setSavingCat(false)
  }

  const addUnit = async () => {
    if (!newUnitName) return
    setSavingUnit(true)
    await fetch('/api/inventory/units', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: newUnitName }) })
    setNewUnitName('')
    loadAll()
    setSavingUnit(false)
  }

  const deleteCategory = async (id: string) => { await fetch(`/api/inventory/categories?id=${id}`, { method: 'DELETE' }); loadAll() }
  const deleteUnit = async (id: string) => { await fetch(`/api/inventory/units?id=${id}`, { method: 'DELETE' }); loadAll() }

  const lowStock = items.filter(i => i.quantity <= i.reorderLevel)
  const outOfStock = items.filter(i => i.quantity === 0)
  const totalStockValue = items.reduce((s, i) => s + i.costPrice * i.quantity, 0)
  const totalRetailValue = items.reduce((s, i) => s + i.sellPrice * i.quantity, 0)

  const filtered = items.filter(i => {
    const matchSearch = i.name.toLowerCase().includes(search.toLowerCase()) || (i.sku || '').toLowerCase().includes(search.toLowerCase())
    const matchCat = catFilter === 'all' || i.category === catFilter
    return matchSearch && matchCat
  })

  const getStockStatus = (item: InventoryItem) => {
    if (item.quantity === 0) return { label: 'OUT', color: 'var(--nx-red)', bg: 'var(--nx-red-dim)' }
    if (item.quantity <= item.reorderLevel) return { label: 'LOW', color: 'var(--nx-amber)', bg: 'var(--nx-amber-dim)' }
    return { label: 'OK', color: 'var(--nx-green)', bg: 'var(--nx-green-dim)' }
  }

  const getCatColor = (catName: string) => categories.find(c => c.name === catName)?.color || 'var(--nx-accent)'

  if (loading) return <Loading />

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Inventory</div>
          <div className="page-sub">Stock management, movements and AI forecasting</div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn" onClick={() => setActiveTab('settings')}>⚙ Categories & Units</button>
          <button className="btn" onClick={() => setActiveTab('add')}>+ Add Item</button>
          <button className="btn btn-ai" onClick={runAI} disabled={analyzing}>
            {analyzing ? '✦ Forecasting...' : '✦ AI Forecast'}
          </button>
        </div>
      </div>

      {outOfStock.length > 0 && (
        <div className="alert-bar danger">
          <span>✕</span>
          <strong>{outOfStock.length} item{outOfStock.length > 1 ? 's' : ''} out of stock:</strong>
          {' '}{outOfStock.map(i => i.name).join(', ')}
        </div>
      )}

      <div className="metric-grid" style={{ marginTop: outOfStock.length > 0 ? '0.75rem' : 0 }}>
        {[
          { label: 'Total SKUs', value: items.length.toString(), color: 'blue', sub: `${categories.length} categories` },
          { label: 'Low / Out', value: `${lowStock.length} / ${outOfStock.length}`, color: lowStock.length > 0 ? 'red' : 'green', sub: 'Need attention' },
          { label: 'Cost Value', value: 'TZS ' + fmtShort(totalStockValue), color: 'amber', sub: 'Capital in stock' },
          { label: 'Retail Value', value: 'TZS ' + fmtShort(totalRetailValue), color: 'green', sub: `TZS ${fmtShort(totalRetailValue - totalStockValue)} potential profit` },
        ].map(m => (
          <div key={m.label} className={`metric-card ${m.color}`}>
            <div className="metric-label">{m.label}</div>
            <div className={`metric-value ${m.color}`}>{m.value}</div>
            <div className="metric-sub">{m.sub}</div>
          </div>
        ))}
      </div>

      <div className="tab-bar">
        {(['overview', 'add', 'movement', 'forecast', 'profit', 'settings'] as const).map(tab => (
          <div key={tab} className={`tab ${activeTab === tab ? 'active' : ''}`} onClick={() => setActiveTab(tab)}>
            {tab === 'forecast' ? '✦ Forecast' : tab === 'settings' ? '⚙ Settings' : tab === 'profit' ? '$ Profit' : tab.charAt(0).toUpperCase() + tab.slice(1)}
          </div>
        ))}
      </div>

      {activeTab === 'profit' && (() => {
        const profitData = items.map(item => {
          const unitMargin = item.sellPrice - item.costPrice
          const marginPct = item.costPrice > 0 ? (unitMargin / item.costPrice) * 100 : 0
          const soldMovements = (item.movements || []).filter(m => m.type === 'out' && (m.reason === 'sale' || m.reason === 'transfer'))
          const totalUnitsSold = soldMovements.reduce((s, m) => s + m.quantity, 0)
          const totalRevenue = totalUnitsSold * item.sellPrice
          const totalCost = totalUnitsSold * item.costPrice
          const totalProfit = totalRevenue - totalCost
          const potentialProfit = (item.sellPrice - item.costPrice) * item.quantity
          return { ...item, unitMargin, marginPct, totalUnitsSold, totalRevenue, totalCost, totalProfit, potentialProfit }
        })
        const filteredProfit = profitData
          .filter(p => p.name.toLowerCase().includes(profitSearch.toLowerCase()) || (p.sku || '').toLowerCase().includes(profitSearch.toLowerCase()))
          .sort((a, b) => b[profitSort] - a[profitSort])
        const totalProfitMade = filteredProfit.reduce((s, p) => s + p.totalProfit, 0)
        const totalRevenue = filteredProfit.reduce((s, p) => s + p.totalRevenue, 0)
        const totalPotential = filteredProfit.reduce((s, p) => s + p.potentialProfit, 0)
        const avgMargin = filteredProfit.length > 0 ? filteredProfit.reduce((s, p) => s + p.marginPct, 0) / filteredProfit.length : 0
        return (
          <div>
            <div className="metric-grid" style={{ marginBottom: '1.25rem' }}>
              {[
                { label: 'Profit Realised', value: 'TZS ' + fmtShort(totalProfitMade), color: totalProfitMade >= 0 ? 'green' : 'red', sub: 'From all sales' },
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
                  <input type="text" placeholder="Search..." value={profitSearch} onChange={e => setProfitSearch(e.target.value)} style={{ width: 160, padding: '5px 10px', fontSize: 12 }} />
                  <select value={profitSort} onChange={e => setProfitSort(e.target.value as typeof profitSort)} style={{ fontSize: 12, padding: '5px 8px' }}>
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
                    <tr><th>#</th><th>Product</th><th>Category</th><th style={{ textAlign: 'right' }}>Cost</th><th style={{ textAlign: 'right' }}>Price</th><th style={{ textAlign: 'right' }}>Margin</th><th style={{ textAlign: 'right' }}>Units Sold</th><th style={{ textAlign: 'right' }}>Revenue</th><th style={{ textAlign: 'right' }}>Profit Made</th><th style={{ textAlign: 'right' }}>Potential</th></tr>
                  </thead>
                  <tbody>
                    {filteredProfit.map((p, idx) => {
                      const marginColor = p.marginPct > 30 ? 'var(--nx-green)' : p.marginPct > 15 ? 'var(--nx-amber)' : 'var(--nx-red)'
                      const maxProfit = filteredProfit[0]?.totalProfit || 1
                      const barWidth = Math.max(4, (p.totalProfit / Math.max(maxProfit, 1)) * 100)
                      const catColor = categories.find(c => c.name === p.category)?.color || 'var(--nx-accent)'
                      return (
                        <tr key={p.id}>
                          <td style={{ fontSize: 12, color: 'var(--nx-text3)', fontWeight: 700 }}>#{idx + 1}</td>
                          <td>
                            <div style={{ fontWeight: 600, fontSize: 13 }}>{p.name}</div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
                              <div style={{ height: 3, width: 70, background: 'var(--nx-surface3)', borderRadius: 2, overflow: 'hidden' }}>
                                <div style={{ height: '100%', width: `${barWidth}%`, background: p.totalProfit > 0 ? 'var(--nx-green)' : 'var(--nx-red)', borderRadius: 2 }} />
                              </div>
                              {p.sku && <span style={{ fontSize: 10, fontFamily: 'var(--nx-mono)', color: 'var(--nx-text3)' }}>{p.sku}</span>}
                            </div>
                          </td>
                          <td><span style={{ fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 20, background: catColor + '22', color: catColor }}>{p.category}</span></td>
                          <td style={{ textAlign: 'right', fontFamily: 'var(--nx-mono)', fontSize: 12, color: 'var(--nx-text3)' }}>{fmtShort(p.costPrice)}</td>
                          <td style={{ textAlign: 'right', fontFamily: 'var(--nx-mono)', fontSize: 12 }}>{fmtShort(p.sellPrice)}</td>
                          <td style={{ textAlign: 'right' }}>
                            <span style={{ fontSize: 12, fontWeight: 800, color: marginColor }}>{p.marginPct.toFixed(1)}%</span>
                            <div style={{ fontSize: 10, color: 'var(--nx-text3)' }}>+{fmt(p.unitMargin)}/unit</div>
                          </td>
                          <td style={{ textAlign: 'right', fontFamily: 'var(--nx-mono)', fontSize: 12 }}>
                            {p.totalUnitsSold > 0 ? <>{p.totalUnitsSold}<div style={{ fontSize: 10, color: 'var(--nx-text3)' }}>{p.unit}</div></> : <span style={{ color: 'var(--nx-text3)' }}>—</span>}
                          </td>
                          <td style={{ textAlign: 'right', fontFamily: 'var(--nx-mono)', fontSize: 12, color: 'var(--nx-blue)' }}>{p.totalRevenue > 0 ? fmtShort(p.totalRevenue) : <span style={{ color: 'var(--nx-text3)' }}>—</span>}</td>
                          <td style={{ textAlign: 'right' }}>
                            <span style={{ fontFamily: 'var(--nx-mono)', fontSize: 13, fontWeight: 800, color: p.totalProfit > 0 ? 'var(--nx-green)' : p.totalProfit < 0 ? 'var(--nx-red)' : 'var(--nx-text3)' }}>
                              {p.totalProfit !== 0 ? fmtShort(p.totalProfit) : '—'}
                            </span>
                          </td>
                          <td style={{ textAlign: 'right', fontFamily: 'var(--nx-mono)', fontSize: 12, color: 'var(--nx-accent)' }}>
                            {fmtShort(p.potentialProfit)}<div style={{ fontSize: 10, color: 'var(--nx-text3)' }}>{p.quantity} in stock</div>
                          </td>
                        </tr>
                      )
                    })}
                    {filteredProfit.length === 0 && <tr><td colSpan={10} style={{ textAlign: 'center', color: 'var(--nx-text3)', padding: '2rem' }}>No products found</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )
      })()}

      {activeTab === 'overview' && (
        <div className="card">
          <div className="card-header">
            <h3>Stock List</h3>
            <div style={{ display: 'flex', gap: 8 }}>
              <input type="text" placeholder="Search name or SKU..." value={search} onChange={e => setSearch(e.target.value)} style={{ width: 200, padding: '5px 10px', fontSize: 12 }} />
              <select value={catFilter} onChange={e => setCatFilter(e.target.value)} style={{ fontSize: 12, padding: '5px 8px' }}>
                <option value="all">All Categories</option>
                {categories.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
              </select>
            </div>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table" style={{ minWidth: 720 }}>
              <thead>
                <tr><th>Item</th><th>SKU</th><th>Category</th><th style={{ textAlign: 'right' }}>Qty</th><th style={{ textAlign: 'right' }}>Cost</th><th style={{ textAlign: 'right' }}>Sell</th><th style={{ textAlign: 'right' }}>Margin</th><th>Units</th><th>Status</th><th></th></tr>
              </thead>
              <tbody>
                {filtered.map(item => {
                  const status = getStockStatus(item)
                  const margin = item.costPrice > 0 ? ((item.sellPrice - item.costPrice) / item.costPrice * 100).toFixed(0) : '0'
                  const catColor = getCatColor(item.category)
                  const allUnits = [{ unit: item.unit, sellPrice: item.sellPrice, label: item.unit }, ...(item.sellingUnits || [])]
                  return (
                    <tr key={item.id}>
                      <td>
                        <div style={{ fontWeight: 600, fontSize: 13 }}>{item.name}</div>
                        {item.supplier && <div style={{ fontSize: 10, color: 'var(--nx-text3)' }}>{item.supplier}</div>}
                      </td>
                      <td style={{ fontFamily: 'var(--nx-mono)', fontSize: 11, color: 'var(--nx-text3)' }}>{item.sku || '—'}</td>
                      <td><span style={{ fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: catColor + '20', color: catColor }}>{item.category}</span></td>
                      <td style={{ textAlign: 'right' }}>
                        <span style={{ fontFamily: 'var(--nx-mono)', fontSize: 13, fontWeight: 600, color: item.quantity === 0 ? 'var(--nx-red)' : item.quantity <= item.reorderLevel ? 'var(--nx-amber)' : 'var(--nx-text)' }}>{item.quantity}</span>
                        <div style={{ fontSize: 9, color: 'var(--nx-text3)' }}>min {item.reorderLevel}</div>
                      </td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--nx-mono)', fontSize: 12 }}>{fmtShort(item.costPrice)}</td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--nx-mono)', fontSize: 12, color: 'var(--nx-green)' }}>{fmtShort(item.sellPrice)}</td>
                      <td style={{ textAlign: 'right' }}>
                        <span style={{ fontSize: 11, fontWeight: 700, color: parseInt(margin) > 30 ? 'var(--nx-green)' : parseInt(margin) > 15 ? 'var(--nx-amber)' : 'var(--nx-red)' }}>{margin}%</span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 3, flexWrap: 'wrap' }}>
                          {allUnits.map((u, i) => <span key={i} style={{ fontSize: 9, padding: '1px 6px', borderRadius: 10, background: 'var(--nx-surface3)', color: 'var(--nx-text2)', fontWeight: 600 }}>{u.unit}</span>)}
                        </div>
                      </td>
                      <td><span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: 20, fontSize: 10, fontWeight: 700, background: status.bg, color: status.color }}>{status.label}</span></td>
                      <td><button className="btn btn-sm" onClick={() => { setSelectedItem(item); setActiveTab('movement') }}>Move</button></td>
                    </tr>
                  )
                })}
                {filtered.length === 0 && <tr><td colSpan={10} style={{ textAlign: 'center', color: 'var(--nx-text3)', padding: '2rem' }}>No items found</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'add' && (
        <div className="card" style={{ maxWidth: 660 }}>
          <div className="card-header"><h3>Add New Item</h3></div>
          <div className="card-body">
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Item Name *</label>
                <input type="text" placeholder="e.g. Mineral Water 500ml" value={newItem.name} onChange={e => setNewItem(f => ({ ...f, name: e.target.value }))} />
              </div>
              <div className="form-group">
                <label className="form-label">Category *</label>
                <select value={newItem.category} onChange={e => setNewItem(f => ({ ...f, category: e.target.value }))}>
                  {categories.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
                </select>
                <div style={{ marginTop: 5, fontSize: 11, color: 'var(--nx-text3)' }}>
                  Don't see your category? <button onClick={() => setActiveTab('settings')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--nx-accent)', fontSize: 11, padding: 0, fontFamily: 'var(--nx-font)' }}>Add one in Settings →</button>
                </div>
              </div>
            </div>
            {generatedSku && (
              <div style={{ marginBottom: '1rem', padding: '10px 14px', background: 'var(--nx-surface2)', borderRadius: 'var(--radius-md)', display: 'flex', alignItems: 'center', gap: 12 }}>
                <div>
                  <div style={{ fontSize: 10, color: 'var(--nx-text3)', fontWeight: 700, textTransform: 'uppercase', marginBottom: 3 }}>Auto-generated Product Code</div>
                  <div style={{ fontFamily: 'var(--nx-mono)', fontSize: 16, fontWeight: 700, color: 'var(--nx-accent)', letterSpacing: '0.05em' }}>{generatedSku}</div>
                </div>
                <div style={{ fontSize: 11, color: 'var(--nx-text3)', flex: 1 }}>Based on category abbreviation + name initials + sequence number</div>
              </div>
            )}
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Cost Price (TZS) *</label>
                <input type="number" placeholder="0" value={newItem.costPrice} onChange={e => setNewItem(f => ({ ...f, costPrice: e.target.value }))} />
              </div>
              <div className="form-group">
                <label className="form-label">Base Selling Price (TZS) *</label>
                <input type="number" placeholder="0" value={newItem.sellPrice} onChange={e => setNewItem(f => ({ ...f, sellPrice: e.target.value }))} />
              </div>
            </div>
            {newItem.costPrice && newItem.sellPrice && parseFloat(newItem.costPrice) > 0 && (
              <div style={{ marginTop: -8, marginBottom: 12, fontSize: 12, color: 'var(--nx-green)', fontWeight: 600 }}>
                Margin: {(((parseFloat(newItem.sellPrice) - parseFloat(newItem.costPrice)) / parseFloat(newItem.costPrice)) * 100).toFixed(1)}% · Profit per unit: TZS {Math.round(parseFloat(newItem.sellPrice) - parseFloat(newItem.costPrice)).toLocaleString()}
              </div>
            )}
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Opening Stock</label>
                <input type="number" placeholder="0" value={newItem.quantity} onChange={e => setNewItem(f => ({ ...f, quantity: e.target.value }))} />
              </div>
              <div className="form-group">
                <label className="form-label">Reorder Level</label>
                <input type="number" placeholder="10" value={newItem.reorderLevel} onChange={e => setNewItem(f => ({ ...f, reorderLevel: e.target.value }))} />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Base Unit *</label>
                <select value={newItem.unit} onChange={e => setNewItem(f => ({ ...f, unit: e.target.value }))}>
                  {units.map(u => <option key={u.id} value={u.name}>{u.name}</option>)}
                </select>
                <div style={{ marginTop: 5, fontSize: 11, color: 'var(--nx-text3)' }}>
                  Need a new unit? <button onClick={() => setActiveTab('settings')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--nx-accent)', fontSize: 11, padding: 0, fontFamily: 'var(--nx-font)' }}>Add in Settings →</button>
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Supplier</label>
                <input type="text" placeholder="Supplier name" value={newItem.supplier} onChange={e => setNewItem(f => ({ ...f, supplier: e.target.value }))} />
              </div>
            </div>
            <div style={{ marginBottom: '1rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700 }}>Additional Selling Units</div>
                  <div style={{ fontSize: 11, color: 'var(--nx-text3)', marginTop: 2 }}>e.g. sell as crates, dozens, bundles with different pricing</div>
                </div>
                <button className="btn btn-sm" onClick={() => setAddingSellingUnit(true)}>+ Add Unit</button>
              </div>
              {sellingUnits.length > 0 && (
                <div style={{ marginBottom: 10 }}>
                  {sellingUnits.map((su, i) => (
                    <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px', background: 'var(--nx-surface2)', borderRadius: 'var(--radius-md)', marginBottom: 5, border: '1px solid var(--nx-border)' }}>
                      <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--nx-accent)' }}>{su.unit}</span>
                      <span style={{ fontSize: 11, color: 'var(--nx-text3)' }}>{su.conversionQty} × {newItem.unit || 'units'}</span>
                      <span style={{ fontSize: 11, color: 'var(--nx-green)', fontFamily: 'var(--nx-mono)' }}>TZS {su.sellPrice.toLocaleString()}</span>
                      {su.label && <span style={{ fontSize: 11, color: 'var(--nx-text3)', flex: 1 }}>"{su.label}"</span>}
                      <button onClick={() => setSellingUnits(prev => prev.filter((_, j) => j !== i))} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--nx-text3)', fontSize: 16, lineHeight: 1 }}>×</button>
                    </div>
                  ))}
                </div>
              )}
              {addingSellingUnit && (
                <div style={{ padding: '12px', background: 'var(--nx-surface2)', borderRadius: 'var(--radius-lg)', border: '1px solid var(--nx-border2)', marginBottom: 8 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 10, color: 'var(--nx-text2)' }}>New Selling Unit</div>
                  <div className="form-row" style={{ marginBottom: 8 }}>
                    <div>
                      <label className="form-label">Unit Name *</label>
                      <select value={newSu.unit} onChange={e => setNewSu(f => ({ ...f, unit: e.target.value }))} style={{ fontSize: 12 }}>
                        <option value="">Select unit...</option>
                        {units.map(u => <option key={u.id} value={u.name}>{u.name}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="form-label">Qty per unit *</label>
                      <input type="number" placeholder={`How many ${newItem.unit || 'base units'}?`} value={newSu.conversionQty} onChange={e => setNewSu(f => ({ ...f, conversionQty: e.target.value }))} style={{ fontSize: 12 }} />
                    </div>
                  </div>
                  <div className="form-row" style={{ marginBottom: 10 }}>
                    <div>
                      <label className="form-label">Selling Price (TZS) *</label>
                      <input type="number" placeholder="Price for this unit" value={newSu.sellPrice} onChange={e => setNewSu(f => ({ ...f, sellPrice: e.target.value }))} style={{ fontSize: 12 }} />
                    </div>
                    <div>
                      <label className="form-label">Label (optional)</label>
                      <input type="text" placeholder={`e.g. Crate of ${newSu.conversionQty}`} value={newSu.label} onChange={e => setNewSu(f => ({ ...f, label: e.target.value }))} style={{ fontSize: 12 }} />
                    </div>
                  </div>
                  {newSu.sellPrice && newSu.conversionQty && newItem.costPrice && (
                    <div style={{ fontSize: 11, color: 'var(--nx-green)', marginBottom: 8, fontWeight: 600 }}>
                      Margin on this unit: {(((parseFloat(newSu.sellPrice) - parseFloat(newItem.costPrice) * parseFloat(newSu.conversionQty)) / (parseFloat(newItem.costPrice) * parseFloat(newSu.conversionQty))) * 100).toFixed(1)}%
                    </div>
                  )}
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button className="btn btn-primary btn-sm" onClick={addSellingUnit} disabled={!newSu.unit || !newSu.sellPrice || !newSu.conversionQty}>Add Unit</button>
                    <button className="btn btn-sm" onClick={() => { setAddingSellingUnit(false); setNewSu({ unit: '', sellPrice: '', conversionQty: '', label: '' }) }}>Cancel</button>
                  </div>
                </div>
              )}
            </div>
            <div className="form-group">
              <label className="form-label">Notes</label>
              <input type="text" placeholder="Any notes..." value={newItem.notes} onChange={e => setNewItem(f => ({ ...f, notes: e.target.value }))} />
            </div>
            <button className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', padding: 10 }} onClick={addItem}
              disabled={!newItem.name || !newItem.costPrice || !newItem.sellPrice || !newItem.category || !newItem.unit}>
              Add to Inventory
            </button>
          </div>
        </div>
      )}

      {activeTab === 'movement' && (
        <div className="two-col" style={{ alignItems: 'start' }}>
          <div className="card">
            <div className="card-header"><h3>Record Stock Movement</h3></div>
            <div className="card-body">
              <div className="form-group">
                <label className="form-label">Select Item</label>
                <select value={selectedItem?.id || ''} onChange={e => {
                  const item = items.find(i => i.id === e.target.value) || null
                  setSelectedItem(item)
                  if (item) setMovementForm(f => ({ ...f, unit: item.unit }))
                }}>
                  <option value="">Choose an item...</option>
                  {items.map(i => <option key={i.id} value={i.id}>{i.name} (stock: {i.quantity} {i.unit})</option>)}
                </select>
              </div>
              {selectedItem && selectedItem.sellingUnits?.length > 0 && (
                <div className="form-group">
                  <label className="form-label">Unit for Movement</label>
                  <select value={movementForm.unit || selectedItem.unit} onChange={e => setMovementForm(f => ({ ...f, unit: e.target.value }))}>
                    <option value={selectedItem.unit}>{selectedItem.unit} (base)</option>
                    {selectedItem.sellingUnits.map((su, i) => <option key={i} value={su.unit}>{su.label || su.unit} ({su.conversionQty} {selectedItem.unit})</option>)}
                  </select>
                </div>
              )}
              <div className="form-group">
                <label className="form-label">Movement Type</label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6 }}>
                  {[
                    { val: 'in', label: '+ Stock In', color: 'var(--nx-green)' },
                    { val: 'out', label: '- Stock Out', color: 'var(--nx-red)' },
                    { val: 'adjustment', label: '≈ Adjust', color: 'var(--nx-blue)' },
                  ].map(t => (
                    <button key={t.val} onClick={() => setMovementForm(f => ({ ...f, type: t.val }))} style={{
                      padding: '8px', border: `1.5px solid ${movementForm.type === t.val ? t.color : 'var(--nx-border2)'}`,
                      borderRadius: 'var(--radius-md)', background: movementForm.type === t.val ? t.color + '20' : 'var(--nx-surface2)',
                      color: movementForm.type === t.val ? t.color : 'var(--nx-text2)',
                      fontSize: 12, fontWeight: movementForm.type === t.val ? 700 : 400,
                      cursor: 'pointer', fontFamily: 'var(--nx-font)',
                    }}>{t.label}</button>
                  ))}
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Quantity *</label>
                <input type="number" placeholder="0" value={movementForm.quantity} onChange={e => setMovementForm(f => ({ ...f, quantity: e.target.value }))} />
              </div>
              <div className="form-group">
                <label className="form-label">Reason</label>
                <select value={movementForm.reason} onChange={e => setMovementForm(f => ({ ...f, reason: e.target.value }))}>
                  {movementForm.type === 'in'
                    ? ['purchase', 'return', 'transfer', 'opening stock'].map(r => <option key={r}>{r}</option>)
                    : movementForm.type === 'out'
                    ? ['sale', 'damage', 'expired', 'transfer', 'sample'].map(r => <option key={r}>{r}</option>)
                    : ['count correction', 'damage write-off', 'reconciliation'].map(r => <option key={r}>{r}</option>)
                  }
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Notes</label>
                <textarea rows={2} value={movementForm.notes} onChange={e => setMovementForm(f => ({ ...f, notes: e.target.value }))} />
              </div>
              <button className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', padding: 10 }} onClick={logMovement}>Record Movement</button>
            </div>
          </div>
          <div className="card">
            <div className="card-header"><h3>Recent Movements</h3></div>
            <div style={{ maxHeight: 500, overflowY: 'auto' }}>
              <table className="data-table">
                <thead><tr><th>Item</th><th>Type</th><th style={{ textAlign: 'right' }}>Qty</th><th>Date</th></tr></thead>
                <tbody>
                  {items.flatMap(i => i.movements.map(m => ({ ...m, itemName: i.name, unit: i.unit })))
                    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
                    .slice(0, 20)
                    .map((m, idx) => (
                      <tr key={idx}>
                        <td style={{ fontSize: 12 }}>{m.itemName}</td>
                        <td><span style={{ fontSize: 10, padding: '2px 6px', borderRadius: 10, fontWeight: 700, background: m.type === 'in' ? 'var(--nx-green-dim)' : m.type === 'out' ? 'var(--nx-red-dim)' : 'var(--nx-blue-dim)', color: m.type === 'in' ? 'var(--nx-green)' : m.type === 'out' ? 'var(--nx-red)' : 'var(--nx-blue)' }}>{m.type.toUpperCase()}</span></td>
                        <td style={{ textAlign: 'right', fontFamily: 'var(--nx-mono)', fontSize: 12 }}>{m.type === 'out' ? '-' : '+'}{m.quantity} {m.unit}</td>
                        <td style={{ fontSize: 11, color: 'var(--nx-text3)' }}>{new Date(m.date).toLocaleDateString()}</td>
                      </tr>
                    ))
                  }
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'forecast' && (
        <div>
          {aiInsight ? (
            <div className="card" style={{ marginBottom: '1.25rem' }}>
              <div className="card-header" style={{ background: 'var(--nx-accent-dim)' }}>
                <h3 style={{ color: 'var(--nx-accent)' }}>✦ AI Inventory Forecast</h3>
              </div>
              <div className="card-body">
                <div className="ai-response" dangerouslySetInnerHTML={{ __html: aiInsight.replace(/### (.*)/g, '<h3>$1</h3>').replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br/>') }} />
              </div>
            </div>
          ) : (
            <div style={{ textAlign: 'center', padding: '4rem', color: 'var(--nx-text2)' }}>
              <div style={{ fontSize: 32, marginBottom: 12 }}>✦</div>
              <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 8 }}>AI Inventory Forecast</div>
              <div style={{ fontSize: 13, marginBottom: 20 }}>Click AI Forecast to get deep analysis of your stock.</div>
              <button className="btn btn-ai" onClick={runAI} disabled={analyzing}>{analyzing ? 'Analyzing...' : 'Generate Forecast'}</button>
            </div>
          )}
          {lowStock.length > 0 && (
            <div className="card">
              <div className="card-header">
                <h3>Reorder Priority List</h3>
                <span style={{ fontSize: 12, color: 'var(--nx-amber)', fontWeight: 600 }}>{lowStock.length} items need restocking</span>
              </div>
              <table className="data-table">
                <thead><tr><th>Item</th><th>SKU</th><th>Current</th><th>Min Level</th><th>Shortfall</th><th>Supplier</th><th>Cost to Restock</th></tr></thead>
                <tbody>
                  {lowStock.map(item => {
                    const shortfall = item.reorderLevel * 2 - item.quantity
                    return (
                      <tr key={item.id}>
                        <td><div style={{ fontWeight: 600 }}>{item.name}</div><div style={{ fontSize: 10, color: 'var(--nx-text3)' }}>{item.category}</div></td>
                        <td style={{ fontFamily: 'var(--nx-mono)', fontSize: 11, color: 'var(--nx-text3)' }}>{item.sku || '—'}</td>
                        <td><span style={{ color: item.quantity === 0 ? 'var(--nx-red)' : 'var(--nx-amber)', fontWeight: 700, fontFamily: 'var(--nx-mono)' }}>{item.quantity} {item.unit}</span></td>
                        <td style={{ fontFamily: 'var(--nx-mono)', fontSize: 12 }}>{item.reorderLevel}</td>
                        <td style={{ color: 'var(--nx-red)', fontFamily: 'var(--nx-mono)', fontSize: 12, fontWeight: 700 }}>{shortfall}</td>
                        <td style={{ fontSize: 12, color: 'var(--nx-text2)' }}>{item.supplier || '—'}</td>
                        <td style={{ fontFamily: 'var(--nx-mono)', fontSize: 12, color: 'var(--nx-amber)' }}>{fmt(shortfall * item.costPrice)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'settings' && (
        <div className="two-col" style={{ alignItems: 'start' }}>
          <div className="card">
            <div className="card-header"><h3>Product Categories</h3></div>
            <div className="card-body">
              <div style={{ display: 'flex', gap: 8, marginBottom: '1rem' }}>
                <input type="text" placeholder="Category name e.g. Beverages" value={newCatName} onChange={e => setNewCatName(e.target.value)} style={{ flex: 1, fontSize: 12 }} onKeyDown={e => e.key === 'Enter' && addCategory()} />
                <input type="color" value={newCatColor} onChange={e => setNewCatColor(e.target.value)} style={{ width: 36, padding: '2px', height: 36, cursor: 'pointer', border: '1px solid var(--nx-border2)', borderRadius: 8, background: 'var(--nx-surface2)' }} />
                <button className="btn btn-primary btn-sm" onClick={addCategory} disabled={savingCat || !newCatName}>{savingCat ? '...' : 'Add'}</button>
              </div>
              <div style={{ fontSize: 11, color: 'var(--nx-text3)', marginBottom: 10 }}>Product codes are auto-generated using the category abbreviation + name initials + sequence number</div>
              <div>
                {categories.map(cat => (
                  <div key={cat.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', borderBottom: '1px solid var(--nx-border)' }}>
                    <div style={{ width: 12, height: 12, borderRadius: 3, background: cat.color, flexShrink: 0 }} />
                    <div style={{ flex: 1 }}><div style={{ fontSize: 13, fontWeight: 600 }}>{cat.name}</div></div>
                    <code style={{ fontSize: 11, fontFamily: 'var(--nx-mono)', color: 'var(--nx-accent)', background: 'var(--nx-accent-dim)', padding: '2px 7px', borderRadius: 6 }}>{cat.abbreviation}</code>
                    <span style={{ fontSize: 11, color: 'var(--nx-text3)' }}>{items.filter(i => i.category === cat.name).length} items</span>
                    <button onClick={() => deleteCategory(cat.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--nx-text3)', fontSize: 16, lineHeight: 1 }}>×</button>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="card">
            <div className="card-header"><h3>Selling Units</h3></div>
            <div className="card-body">
              <div style={{ display: 'flex', gap: 8, marginBottom: '1rem' }}>
                <input type="text" placeholder="Unit name e.g. crate, dozen, sachet" value={newUnitName} onChange={e => setNewUnitName(e.target.value)} style={{ flex: 1, fontSize: 12 }} onKeyDown={e => e.key === 'Enter' && addUnit()} />
                <button className="btn btn-primary btn-sm" onClick={addUnit} disabled={savingUnit || !newUnitName}>{savingUnit ? '...' : 'Add'}</button>
              </div>
              <div style={{ fontSize: 11, color: 'var(--nx-text3)', marginBottom: 10 }}>These units are available when adding products. You can assign multiple selling units per product with different prices.</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {units.map(unit => (
                  <div key={unit.id} style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '4px 10px', background: 'var(--nx-surface2)', border: '1px solid var(--nx-border)', borderRadius: 20 }}>
                    <span style={{ fontSize: 12, fontWeight: 600 }}>{unit.name}</span>
                    <button onClick={() => deleteUnit(unit.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--nx-text3)', fontSize: 14, lineHeight: 1, padding: 0 }}>×</button>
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