'use client'
import { useEffect, useState } from 'react'

const fmt = (n: number) => 'TZS ' + Math.round(n).toLocaleString()
const fmtShort = (n: number) => {
  if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M'
  if (n >= 1000) return (n / 1000).toFixed(0) + 'K'
  return Math.round(n).toString()
}

interface InventoryItem {
  id: string
  name: string
  sku?: string
  category: string
  businessUnit?: string
  costPrice: number
  sellPrice: number
  quantity: number
  reorderLevel: number
  unit: string
  supplier?: string
  notes?: string
  movements: Array<{ type: string; quantity: number; date: string; reason?: string }>
}

const CATEGORIES = ['Electronics', 'Office Supplies', 'Consumables', 'Furniture', 'Clothing', 'Food & Beverage', 'Raw Materials', 'Finished Goods', 'Other']
const UNITS = ['pcs', 'kg', 'g', 'litre', 'box', 'carton', 'ream', 'roll', 'set', 'pair']
const BIZ_UNITS = ['General', 'Trading', 'Retail Shop', 'Services', 'Import/Export']

export default function InventoryPage() {
  const [items, setItems] = useState<InventoryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'overview' | 'add' | 'movement' | 'forecast'>('overview')
  const [selectedItem, setSelectedItem] = useState<InventoryItem | null>(null)
  const [movementForm, setMovementForm] = useState({ type: 'out', quantity: '', reason: 'sale', notes: '' })
  const [aiInsight, setAiInsight] = useState('')
  const [analyzing, setAnalyzing] = useState(false)
  const [search, setSearch] = useState('')
  const [catFilter, setCatFilter] = useState('all')
  const [newItem, setNewItem] = useState({
    name: '', sku: '', category: 'Electronics', businessUnit: 'General',
    costPrice: '', sellPrice: '', quantity: '', reorderLevel: '10',
    unit: 'pcs', supplier: '', notes: ''
  })

  const loadItems = () => {
    fetch('/api/inventory').then(r => r.json()).then(d => {
      setItems(d.items || [])
      setLoading(false)
    })
  }

  useEffect(() => { loadItems() }, [])

  const addItem = async () => {
    if (!newItem.name || !newItem.costPrice || !newItem.sellPrice) return
    const res = await fetch('/api/inventory', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...newItem,
        costPrice: parseFloat(newItem.costPrice),
        sellPrice: parseFloat(newItem.sellPrice),
        quantity: parseInt(newItem.quantity) || 0,
        reorderLevel: parseInt(newItem.reorderLevel) || 10,
        sku: newItem.sku || undefined,
        supplier: newItem.supplier || undefined,
      })
    })
    if (res.ok) {
      loadItems()
      setActiveTab('overview')
      setNewItem({ name: '', sku: '', category: 'Electronics', businessUnit: 'General', costPrice: '', sellPrice: '', quantity: '', reorderLevel: '10', unit: 'pcs', supplier: '', notes: '' })
    }
  }

  const logMovement = async () => {
    if (!selectedItem || !movementForm.quantity) return
    const res = await fetch(`/api/inventory/${selectedItem.id}/movement`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: movementForm.type,
        quantity: parseInt(movementForm.quantity),
        reason: movementForm.reason,
        notes: movementForm.notes,
      })
    })
    if (res.ok) {
      loadItems()
      setMovementForm({ type: 'out', quantity: '', reason: 'sale', notes: '' })
      setSelectedItem(null)
      setActiveTab('overview')
    }
  }

  const runAI = async () => {
    setAnalyzing(true)
    const res = await fetch('/api/ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'inventory' })
    })
    const data = await res.json()
    setAiInsight(data.analysis || '')
    setAnalyzing(false)
    setActiveTab('forecast')
  }

  const lowStock = items.filter(i => i.quantity <= i.reorderLevel)
  const outOfStock = items.filter(i => i.quantity === 0)
  const totalStockValue = items.reduce((s, i) => s + i.costPrice * i.quantity, 0)
  const totalRetailValue = items.reduce((s, i) => s + i.sellPrice * i.quantity, 0)

  const filtered = items.filter(i => {
    const matchSearch = i.name.toLowerCase().includes(search.toLowerCase()) || (i.sku || '').toLowerCase().includes(search.toLowerCase())
    const matchCat = catFilter === 'all' || i.category === catFilter
    return matchSearch && matchCat
  })

  const categories = ['all', ...Array.from(new Set(items.map(i => i.category)))]

  const getStockStatus = (item: InventoryItem) => {
    if (item.quantity === 0) return { label: 'OUT', color: 'var(--red)', bg: 'var(--red-bg)' }
    if (item.quantity <= item.reorderLevel) return { label: 'LOW', color: 'var(--amber)', bg: 'var(--amber-bg)' }
    return { label: 'OK', color: 'var(--green)', bg: 'var(--green-bg)' }
  }

  // Sales velocity from movements
  const getSalesVelocity = (item: InventoryItem) => {
    const outMovements = item.movements.filter(m => m.type === 'out' && m.reason === 'sale')
    if (outMovements.length < 2) return null
    const totalSold = outMovements.reduce((s, m) => s + m.quantity, 0)
    const avgPerDay = totalSold / 30 // rough estimate
    return { avgPerDay, daysUntilOut: avgPerDay > 0 ? Math.floor(item.quantity / avgPerDay) : Infinity }
  }

  if (loading) return <div style={{ padding: '2rem', color: 'var(--text-secondary)' }}>Loading inventory...</div>

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Inventory</div>
          <div className="page-sub">Stock management, movements, and AI forecasting</div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn" onClick={() => setActiveTab('add')}>+ Add Item</button>
          <button className="btn btn-ai" onClick={runAI} disabled={analyzing}>
            {analyzing ? '✦ Forecasting...' : '✦ AI Forecast'}
          </button>
        </div>
      </div>

      {/* Alerts */}
      {outOfStock.length > 0 && (
        <div className="alert-bar danger">
          <span>✕</span>
          <strong>{outOfStock.length} item{outOfStock.length > 1 ? 's' : ''} out of stock:</strong>
          {outOfStock.map(i => i.name).join(', ')}
        </div>
      )}
      {lowStock.length > 0 && outOfStock.length === 0 && (
        <div className="alert-bar warning">
          <span>⚠</span>
          <strong>{lowStock.length} items below reorder level</strong> — consider restocking soon
        </div>
      )}

      {/* Metrics */}
      <div className="metric-grid" style={{ marginTop: '1rem' }}>
        {[
          { label: 'Total SKUs', value: items.length.toString(), color: 'blue', sub: `${categories.length - 1} categories` },
          { label: 'Low / Out of Stock', value: `${lowStock.length} / ${outOfStock.length}`, color: lowStock.length > 0 ? 'red' : 'green', sub: 'Need attention' },
          { label: 'Cost Value', value: 'TZS ' + fmtShort(totalStockValue), color: 'amber', sub: 'Capital in stock' },
          { label: 'Retail Value', value: 'TZS ' + fmtShort(totalRetailValue), color: 'green', sub: `TZS ${fmtShort(totalRetailValue - totalStockValue)} potential profit` },
        ].map(m => (
          <div key={m.label} className="metric-card">
            <div className="metric-label">{m.label}</div>
            <div className={`metric-value ${m.color}`}>{m.value}</div>
            <div className="metric-sub">{m.sub}</div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="tab-bar" style={{ marginTop: '1.25rem' }}>
        {(['overview', 'add', 'movement', 'forecast'] as const).map(tab => (
          <div key={tab} className={`tab ${activeTab === tab ? 'active' : ''}`} onClick={() => setActiveTab(tab)}
            style={{ textTransform: 'capitalize' }}>
            {tab === 'forecast' ? '✦ AI Forecast' : tab}
          </div>
        ))}
      </div>

      {/* Overview tab */}
      {activeTab === 'overview' && (
        <div className="card">
          <div className="card-header">
            <h3>Stock List</h3>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                type="text"
                placeholder="Search name or SKU..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                style={{ width: 200, padding: '5px 10px', fontSize: 12 }}
              />
              <select value={catFilter} onChange={e => setCatFilter(e.target.value)} style={{ fontSize: 12, padding: '5px 8px' }}>
                {categories.map(c => <option key={c}>{c}</option>)}
              </select>
            </div>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table" style={{ minWidth: 700 }}>
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Category</th>
                  <th style={{ textAlign: 'right' }}>Qty</th>
                  <th style={{ textAlign: 'right' }}>Cost</th>
                  <th style={{ textAlign: 'right' }}>Sell</th>
                  <th style={{ textAlign: 'right' }}>Margin</th>
                  <th style={{ textAlign: 'right' }}>Stock Value</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(item => {
                  const status = getStockStatus(item)
                  const margin = ((item.sellPrice - item.costPrice) / item.costPrice * 100).toFixed(0)
                  const velocity = getSalesVelocity(item)
                  return (
                    <tr key={item.id}>
                      <td>
                        <div style={{ fontWeight: 500, fontSize: 13 }}>{item.name}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
                          {item.sku || 'No SKU'} · {item.unit}
                          {velocity && <span style={{ color: 'var(--blue)' }}> · ~{velocity.daysUntilOut}d stock</span>}
                        </div>
                      </td>
                      <td style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{item.category}</td>
                      <td style={{ textAlign: 'right' }}>
                        <span style={{ fontFamily: 'var(--font-mono)', fontSize: 13, fontWeight: 600, color: item.quantity === 0 ? 'var(--red)' : item.quantity <= item.reorderLevel ? 'var(--amber)' : 'var(--text)' }}>
                          {item.quantity}
                        </span>
                        <div style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>min: {item.reorderLevel}</div>
                        <div className="stock-bar" style={{ width: 50, marginLeft: 'auto' }}>
                          <div className="stock-bar-fill" style={{
                            width: `${Math.min(100, (item.quantity / (item.reorderLevel * 3)) * 100)}%`,
                            background: item.quantity === 0 ? 'var(--red-mid)' : item.quantity <= item.reorderLevel ? 'var(--amber-mid)' : 'var(--green-mid)'
                          }} />
                        </div>
                      </td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontSize: 12 }}>{fmtShort(item.costPrice)}</td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontSize: 12 }}>{fmtShort(item.sellPrice)}</td>
                      <td style={{ textAlign: 'right' }}>
                        <span style={{ fontSize: 12, fontWeight: 600, color: parseInt(margin) > 30 ? 'var(--green)' : parseInt(margin) > 15 ? 'var(--amber)' : 'var(--red)' }}>
                          {margin}%
                        </span>
                      </td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--blue)' }}>
                        {fmtShort(item.costPrice * item.quantity)}
                      </td>
                      <td>
                        <span style={{
                          display: 'inline-block',
                          padding: '2px 8px',
                          borderRadius: 20,
                          fontSize: 10,
                          fontWeight: 700,
                          background: status.bg,
                          color: status.color
                        }}>{status.label}</span>
                      </td>
                      <td>
                        <button
                          className="btn btn-sm"
                          onClick={() => { setSelectedItem(item); setActiveTab('movement') }}
                        >
                          Stock Move
                        </button>
                      </td>
                    </tr>
                  )
                })}
                {filtered.length === 0 && (
                  <tr><td colSpan={9} style={{ textAlign: 'center', color: 'var(--text-tertiary)', padding: '2rem' }}>
                    No items found
                  </td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Item tab */}
      {activeTab === 'add' && (
        <div className="card" style={{ maxWidth: 620 }}>
          <div className="card-header"><h3>Add New Item</h3></div>
          <div className="card-body">
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Item Name *</label>
                <input type="text" placeholder="e.g. Samsung Galaxy A54" value={newItem.name} onChange={e => setNewItem(f => ({ ...f, name: e.target.value }))} />
              </div>
              <div className="form-group">
                <label className="form-label">SKU / Code</label>
                <input type="text" placeholder="e.g. TECH-001" value={newItem.sku} onChange={e => setNewItem(f => ({ ...f, sku: e.target.value }))} />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Category</label>
                <select value={newItem.category} onChange={e => setNewItem(f => ({ ...f, category: e.target.value }))}>
                  {CATEGORIES.map(c => <option key={c}>{c}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Business Unit</label>
                <select value={newItem.businessUnit} onChange={e => setNewItem(f => ({ ...f, businessUnit: e.target.value }))}>
                  {BIZ_UNITS.map(u => <option key={u}>{u}</option>)}
                </select>
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Cost Price (TZS) *</label>
                <input type="number" placeholder="0" value={newItem.costPrice} onChange={e => setNewItem(f => ({ ...f, costPrice: e.target.value }))} />
              </div>
              <div className="form-group">
                <label className="form-label">Selling Price (TZS) *</label>
                <input type="number" placeholder="0" value={newItem.sellPrice} onChange={e => setNewItem(f => ({ ...f, sellPrice: e.target.value }))} />
              </div>
            </div>
            {newItem.costPrice && newItem.sellPrice && (
              <div style={{ marginTop: -8, marginBottom: 12, fontSize: 12, color: 'var(--green)', fontWeight: 600 }}>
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
                <label className="form-label">Unit</label>
                <select value={newItem.unit} onChange={e => setNewItem(f => ({ ...f, unit: e.target.value }))}>
                  {UNITS.map(u => <option key={u}>{u}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Supplier</label>
                <input type="text" placeholder="Supplier name" value={newItem.supplier} onChange={e => setNewItem(f => ({ ...f, supplier: e.target.value }))} />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Notes</label>
              <textarea rows={2} placeholder="Any notes..." value={newItem.notes} onChange={e => setNewItem(f => ({ ...f, notes: e.target.value }))} />
            </div>
            <button className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', padding: 10 }} onClick={addItem}>
              Add to Inventory
            </button>
          </div>
        </div>
      )}

      {/* Movement tab */}
      {activeTab === 'movement' && (
        <div className="two-col" style={{ alignItems: 'start' }}>
          <div className="card">
            <div className="card-header"><h3>Record Stock Movement</h3></div>
            <div className="card-body">
              <div className="form-group">
                <label className="form-label">Select Item</label>
                <select
                  value={selectedItem?.id || ''}
                  onChange={e => setSelectedItem(items.find(i => i.id === e.target.value) || null)}
                >
                  <option value="">Choose an item...</option>
                  {items.map(i => <option key={i.id} value={i.id}>{i.name} (stock: {i.quantity} {i.unit})</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Movement Type</label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6 }}>
                  {[
                    { val: 'in', label: '+ Stock In', color: 'var(--green)' },
                    { val: 'out', label: '- Stock Out', color: 'var(--red)' },
                    { val: 'adjustment', label: '≈ Adjust', color: 'var(--blue)' },
                  ].map(t => (
                    <button
                      key={t.val}
                      onClick={() => setMovementForm(f => ({ ...f, type: t.val }))}
                      style={{
                        padding: '8px',
                        border: `1.5px solid ${movementForm.type === t.val ? t.color : 'var(--border-md)'}`,
                        borderRadius: 'var(--radius-md)',
                        background: movementForm.type === t.val ? t.color + '15' : 'var(--bg-card)',
                        color: movementForm.type === t.val ? t.color : 'var(--text-secondary)',
                        fontSize: 12,
                        fontWeight: movementForm.type === t.val ? 600 : 400,
                        cursor: 'pointer',
                        fontFamily: 'var(--font)',
                      }}
                    >{t.label}</button>
                  ))}
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Quantity *</label>
                <input
                  type="number"
                  placeholder="0"
                  value={movementForm.quantity}
                  onChange={e => setMovementForm(f => ({ ...f, quantity: e.target.value }))}
                />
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
              <button className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', padding: 10 }} onClick={logMovement}>
                Record Movement
              </button>
            </div>
          </div>

          {/* Recent movements */}
          <div className="card">
            <div className="card-header"><h3>Recent Movements</h3></div>
            <div style={{ maxHeight: 500, overflowY: 'auto' }}>
              <table className="data-table">
                <thead>
                  <tr><th>Item</th><th>Type</th><th style={{ textAlign: 'right' }}>Qty</th><th>Date</th></tr>
                </thead>
                <tbody>
                  {items.flatMap(i => i.movements.map(m => ({ ...m, itemName: i.name, unit: i.unit })))
                    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
                    .slice(0, 20)
                    .map((m, idx) => (
                      <tr key={idx}>
                        <td style={{ fontSize: 12 }}>{m.itemName}</td>
                        <td>
                          <span style={{
                            fontSize: 10, padding: '2px 6px', borderRadius: 10, fontWeight: 700,
                            background: m.type === 'in' ? 'var(--green-bg)' : m.type === 'out' ? 'var(--red-bg)' : 'var(--blue-bg)',
                            color: m.type === 'in' ? 'var(--green)' : m.type === 'out' ? 'var(--red)' : 'var(--blue)',
                          }}>
                            {m.type.toUpperCase()}
                          </span>
                          {m.reason && <div style={{ fontSize: 10, color: 'var(--text-tertiary)', marginTop: 2 }}>{m.reason}</div>}
                        </td>
                        <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontSize: 12 }}>
                          {m.type === 'out' ? '-' : '+'}{m.quantity} {m.unit}
                        </td>
                        <td style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
                          {new Date(m.date).toLocaleDateString()}
                        </td>
                      </tr>
                    ))
                  }
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Forecast tab */}
      {activeTab === 'forecast' && (
        <div>
          {aiInsight ? (
            <div className="card" style={{ marginBottom: '1.25rem' }}>
              <div className="card-header" style={{ background: 'var(--blue-bg)' }}>
                <h3 style={{ color: 'var(--blue)' }}>✦ AI Inventory Analysis & Forecast</h3>
                <span style={{ fontSize: 11, color: 'var(--blue)', fontFamily: 'var(--font-mono)' }}>Based on your real stock data</span>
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
          ) : (
            <div style={{ textAlign: 'center', padding: '4rem', color: 'var(--text-secondary)' }}>
              <div style={{ fontSize: 32, marginBottom: 12 }}>✦</div>
              <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 8 }}>AI Inventory Forecast</div>
              <div style={{ fontSize: 13, marginBottom: 20 }}>Click the AI Forecast button to get deep analysis of your stock, identify slow-movers, and forecast restocking needs.</div>
              <button className="btn btn-ai" onClick={runAI} disabled={analyzing}>
                {analyzing ? 'Analyzing...' : 'Generate Forecast'}
              </button>
            </div>
          )}

          {/* Reorder table */}
          {lowStock.length > 0 && (
            <div className="card">
              <div className="card-header">
                <h3>Reorder Priority List</h3>
                <span style={{ fontSize: 12, color: 'var(--amber)', fontWeight: 600 }}>{lowStock.length} items need restocking</span>
              </div>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Item</th><th>Current Stock</th><th>Reorder At</th><th>Shortfall</th><th>Supplier</th><th>Cost to Restock</th>
                  </tr>
                </thead>
                <tbody>
                  {lowStock.map(item => {
                    const shortfall = item.reorderLevel * 2 - item.quantity
                    return (
                      <tr key={item.id}>
                        <td>
                          <div style={{ fontWeight: 500 }}>{item.name}</div>
                          <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{item.category}</div>
                        </td>
                        <td>
                          <span style={{ color: item.quantity === 0 ? 'var(--red)' : 'var(--amber)', fontWeight: 600, fontFamily: 'var(--font-mono)' }}>
                            {item.quantity} {item.unit}
                          </span>
                        </td>
                        <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{item.reorderLevel} {item.unit}</td>
                        <td style={{ color: 'var(--red)', fontFamily: 'var(--font-mono)', fontSize: 12 }}>{shortfall} {item.unit}</td>
                        <td style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{item.supplier || '—'}</td>
                        <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--amber)' }}>
                          {fmt(shortfall * item.costPrice)}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
