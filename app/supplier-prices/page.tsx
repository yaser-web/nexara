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

interface SupplierPrice {
  id: string
  supplierId: string
  itemName: string
  unitCost: number
  minOrderQty: number
  currency: string
  notes?: string
  lastUpdated: string
  inventoryItemId?: string
}

interface Supplier { id: string; name: string }
interface InventoryItem { id: string; name: string; costPrice: number }

export default function SupplierPricesPage() {
  const [prices, setPrices] = useState<SupplierPrice[]>([])
  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [inventory, setInventory] = useState<InventoryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [filterSupplier, setFilterSupplier] = useState('all')
  const [form, setForm] = useState({ supplierId: '', itemName: '', inventoryItemId: '', unitCost: '', minOrderQty: '1', currency: 'TZS', notes: '' })

  const load = async () => {
    const [priceData, supplierData, invData] = await Promise.all([
      fetch('/api/supplier-prices').then(r => r.json()).catch(() => ({ prices: [] })),
      fetch('/api/suppliers').then(r => r.json()).catch(() => ({ suppliers: [] })),
      fetch('/api/inventory').then(r => r.json()).catch(() => ({ items: [] })),
    ])
    setPrices(priceData.prices || [])
    setSuppliers(supplierData.suppliers || [])
    setInventory(invData.items || [])
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const save = async () => {
    if (!form.supplierId || !form.itemName || !form.unitCost) return
    setSaving(true)
    await fetch('/api/supplier-prices', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...form, unitCost: parseFloat(form.unitCost), minOrderQty: parseInt(form.minOrderQty) || 1, inventoryItemId: form.inventoryItemId || undefined })
    })
    load()
    setShowForm(false)
    setForm({ supplierId: '', itemName: '', inventoryItemId: '', unitCost: '', minOrderQty: '1', currency: 'TZS', notes: '' })
    setSaving(false)
  }

  const filtered = filterSupplier === 'all' ? prices : prices.filter(p => p.supplierId === filterSupplier)

  const itemBestPrices: Record<string, number> = {}
  prices.forEach(p => { if (!itemBestPrices[p.itemName] || p.unitCost < itemBestPrices[p.itemName]) itemBestPrices[p.itemName] = p.unitCost })

  const getComparison = (price: SupplierPrice) => {
    const invItem = inventory.find(i => i.id === price.inventoryItemId)
    if (!invItem) return null
    const diff = price.unitCost - invItem.costPrice
    const pct = ((diff / invItem.costPrice) * 100).toFixed(1)
    return { currentCost: invItem.costPrice, diff, pct: parseFloat(pct) }
  }

  if (loading) return <Loading />

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Supplier Price List</div>
          <div className="page-sub">Compare prices across suppliers and spot cost increases</div>
        </div>
        <button className="btn btn-primary" onClick={() => setShowForm(!showForm)}>
          {showForm ? 'Cancel' : '+ Add Price'}
        </button>
      </div>

      {showForm && (
        <div className="card" style={{ marginBottom: '1.25rem', maxWidth: 580 }}>
          <div className="card-header"><h3>Add Supplier Price</h3></div>
          <div className="card-body">
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Supplier *</label>
                <select value={form.supplierId} onChange={e => setForm(f => ({ ...f, supplierId: e.target.value }))}>
                  <option value="">Select supplier...</option>
                  {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Link to Inventory Item</label>
                <select value={form.inventoryItemId} onChange={e => {
                  const item = inventory.find(i => i.id === e.target.value)
                  setForm(f => ({ ...f, inventoryItemId: e.target.value, itemName: item?.name || f.itemName }))
                }}>
                  <option value="">Optional — link to inventory</option>
                  {inventory.map(i => <option key={i.id} value={i.id}>{i.name} (current: {fmt(i.costPrice)})</option>)}
                </select>
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Item Name *</label>
              <input type="text" placeholder="Product name as supplier calls it" value={form.itemName} onChange={e => setForm(f => ({ ...f, itemName: e.target.value }))} />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Unit Cost *</label>
                <input type="number" placeholder="0" value={form.unitCost} onChange={e => setForm(f => ({ ...f, unitCost: e.target.value }))} />
              </div>
              <div className="form-group">
                <label className="form-label">Min Order Qty</label>
                <input type="number" placeholder="1" value={form.minOrderQty} onChange={e => setForm(f => ({ ...f, minOrderQty: e.target.value }))} />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Notes</label>
              <input type="text" placeholder="Any notes about this price..." value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
            </div>
            <button className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', padding: 10 }} onClick={save} disabled={saving}>
              {saving ? 'Saving...' : 'Save Price'}
            </button>
          </div>
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <h3>Price Comparison</h3>
          <select value={filterSupplier} onChange={e => setFilterSupplier(e.target.value)} style={{ fontSize: 12, padding: '5px 8px', width: 'auto' }}>
            <option value="all">All Suppliers</option>
            {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
        {filtered.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--nx-text3)', fontSize: 13 }}>
            No prices added yet. Add supplier prices to compare costs.
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Item</th><th>Supplier</th>
                  <th style={{ textAlign: 'right' }}>Their Price</th>
                  <th style={{ textAlign: 'right' }}>Your Cost</th>
                  <th style={{ textAlign: 'right' }}>Difference</th>
                  <th style={{ textAlign: 'right' }}>Min Qty</th>
                  <th>Best Price</th><th>Updated</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(price => {
                  const supplier = suppliers.find(s => s.id === price.supplierId)
                  const comp = getComparison(price)
                  const isBest = price.unitCost === itemBestPrices[price.itemName]
                  return (
                    <tr key={price.id}>
                      <td>
                        <div style={{ fontWeight: 600, fontSize: 12 }}>{price.itemName}</div>
                        {price.notes && <div style={{ fontSize: 10, color: 'var(--nx-text3)' }}>{price.notes}</div>}
                      </td>
                      <td style={{ fontSize: 12, color: 'var(--nx-text2)' }}>{supplier?.name || '—'}</td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--nx-mono)', fontSize: 12, fontWeight: 600 }}>{fmt(price.unitCost)}</td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--nx-mono)', fontSize: 12, color: 'var(--nx-text3)' }}>{comp ? fmt(comp.currentCost) : '—'}</td>
                      <td style={{ textAlign: 'right' }}>
                        {comp ? (
                          <span style={{ fontSize: 11, fontWeight: 700, color: comp.diff > 0 ? 'var(--nx-red)' : comp.diff < 0 ? 'var(--nx-green)' : 'var(--nx-text3)' }}>
                            {comp.diff > 0 ? '+' : ''}{comp.pct}%
                          </span>
                        ) : '—'}
                      </td>
                      <td style={{ textAlign: 'right', fontSize: 12, color: 'var(--nx-text2)' }}>{price.minOrderQty}</td>
                      <td>{isBest && <span style={{ fontSize: 9, fontWeight: 700, padding: '2px 7px', borderRadius: 20, background: 'var(--nx-green-dim)', color: 'var(--nx-green)' }}>BEST</span>}</td>
                      <td style={{ fontSize: 10, color: 'var(--nx-text3)' }}>{new Date(price.lastUpdated).toLocaleDateString()}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}