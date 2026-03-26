'use client'
import { useEffect, useState } from 'react'
import Loading from '@/components/Loading'

const fmt = (n: number) => 'TZS ' + Math.round(n).toLocaleString()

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
  supplier?: string
  notes?: string
}

export default function ProductsPage() {
  const [items, setItems] = useState<InventoryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('all')
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid')
  const [showCostPrice, setShowCostPrice] = useState(true)
  const [showMargin, setShowMargin] = useState(true)
  const [showStock, setShowStock] = useState(true)
  const [pdfMode, setPdfMode] = useState<'internal' | 'customer'>('internal')
  const [businessName, setBusinessName] = useState('My Business')
  const [showPdfOptions, setShowPdfOptions] = useState(false)

  useEffect(() => {
    fetch('/api/inventory').then(r => r.json()).then(d => {
      setItems(d.items || [])
      setLoading(false)
    })
  }, [])

  const categories = ['all', ...Array.from(new Set(items.map(i => i.category))).sort()]

  const filtered = items.filter(i => {
    const matchSearch = i.name.toLowerCase().includes(search.toLowerCase()) ||
      (i.sku || '').toLowerCase().includes(search.toLowerCase()) ||
      i.category.toLowerCase().includes(search.toLowerCase())
    const matchCat = selectedCategory === 'all' || i.category === selectedCategory
    return matchSearch && matchCat
  })

  const groupedByCategory = categories
    .filter(c => c !== 'all')
    .map(cat => ({ category: cat, items: filtered.filter(i => i.category === cat) }))
    .filter(g => g.items.length > 0)

  const displayGroups = selectedCategory === 'all' ? groupedByCategory : groupedByCategory.filter(g => g.category === selectedCategory)
  const isCustomer = pdfMode === 'customer'

  const exportPDF = () => {
    const html = `<!DOCTYPE html>
<html><head><meta charset="UTF-8"><title>${isCustomer ? 'Price List' : 'Product Catalog'} — ${businessName}</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{font-family:Arial,sans-serif;font-size:12px;color:#1a1a1a;padding:30px}
  .header{border-bottom:3px solid #185FA5;padding-bottom:16px;margin-bottom:24px;display:flex;justify-content:space-between;align-items:flex-end}
  .company{font-size:24px;font-weight:700;color:#185FA5}
  .doc-title{font-size:13px;color:#6b6b6b;margin-top:4px}
  .date-info{text-align:right;font-size:11px;color:#9a9a9a}
  .category-section{margin-bottom:24px}
  .category-header{background:#185FA5;color:white;padding:8px 12px;font-size:13px;font-weight:700;border-radius:4px 4px 0 0}
  table{width:100%;border-collapse:collapse}
  th{background:#E6F1FB;color:#185FA5;padding:7px 10px;text-align:left;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.05em}
  td{padding:8px 10px;border-bottom:.5px solid #e8e8e8;font-size:12px}
  tr:last-child td{border-bottom:none}
  tr:nth-child(even){background:#fafafa}
  .price{font-family:'Courier New',monospace;font-weight:700}
  .sell-price{color:#185FA5}
  .margin-good{color:#3B6D11}
  .margin-ok{color:#854F0B}
  .margin-low{color:#A32D2D}
  .sku{font-family:'Courier New',monospace;font-size:10px;color:#9a9a9a}
  .footer{margin-top:30px;border-top:.5px solid #e8e8e8;padding-top:12px;display:flex;justify-content:space-between;font-size:10px;color:#9a9a9a}
  @media print{@page{margin:1cm;size:A4}body{padding:0}}
</style></head><body>
<div class="header">
  <div><div class="company">${businessName}</div><div class="doc-title">${isCustomer ? 'Official Price List' : 'Internal Product Catalog'}${selectedCategory !== 'all' ? ` — ${selectedCategory}` : ''}</div></div>
  <div class="date-info">Date: ${new Date().toLocaleDateString()}<br>Products: ${filtered.length}<br>${isCustomer ? 'Prices valid as of: ' + new Date().toLocaleDateString() : 'For internal use only'}</div>
</div>
${displayGroups.map(group => `
<div class="category-section">
  <div class="category-header">${group.category} (${group.items.length} items)</div>
  <table><thead><tr>
    <th>Product</th><th>SKU</th>
    ${!isCustomer && showCostPrice ? '<th style="text-align:right">Cost Price</th>' : ''}
    <th style="text-align:right">Price</th>
    ${!isCustomer && showMargin ? '<th style="text-align:right">Margin</th>' : ''}
    ${showStock && !isCustomer ? '<th style="text-align:right">Stock</th>' : ''}
    <th>Unit</th>
  </tr></thead><tbody>
  ${group.items.map(item => {
    const margin = ((item.sellPrice - item.costPrice) / item.costPrice * 100).toFixed(0)
    const marginClass = parseInt(margin) > 30 ? 'margin-good' : parseInt(margin) > 15 ? 'margin-ok' : 'margin-low'
    return `<tr>
      <td><strong>${item.name}</strong></td>
      <td class="sku">${item.sku || '—'}</td>
      ${!isCustomer && showCostPrice ? `<td class="price" style="text-align:right">TZS ${Math.round(item.costPrice).toLocaleString()}</td>` : ''}
      <td class="price sell-price" style="text-align:right">TZS ${Math.round(item.sellPrice).toLocaleString()}</td>
      ${!isCustomer && showMargin ? `<td class="${marginClass}" style="text-align:right">${margin}%</td>` : ''}
      ${showStock && !isCustomer ? `<td style="text-align:right">${item.quantity}</td>` : ''}
      <td>${item.unit}</td>
    </tr>`
  }).join('')}
  </tbody></table>
</div>`).join('')}
<div class="footer"><span>${businessName}</span><span>${isCustomer ? 'Thank you for your business!' : 'Confidential — Internal Use Only'}</span><span>Generated: ${new Date().toLocaleString()}</span></div>
<script>window.onload = () => window.print()</script>
</body></html>`

    const win = window.open('', '_blank')
    if (win) { win.document.write(html); win.document.close() }
    setShowPdfOptions(false)
  }

  if (loading) return <Loading />

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Product Catalog</div>
          <div className="page-sub">Browse all products by category — export for internal use or send to customers</div>
        </div>
        <div style={{ display: 'flex', gap: 8, position: 'relative' }}>
          <a href="/inventory" className="btn">Manage Stock</a>
          <button className="btn btn-primary" onClick={() => setShowPdfOptions(!showPdfOptions)}>🖨 Export PDF ▾</button>

          {showPdfOptions && (
            <>
              <div onClick={() => setShowPdfOptions(false)} style={{ position: 'fixed', inset: 0, zIndex: 99 }} />
              <div style={{ position: 'absolute', top: '100%', right: 0, marginTop: 6, background: 'var(--nx-surface)', border: '1px solid var(--nx-border2)', borderRadius: 'var(--radius-lg)', padding: '1rem', width: 280, zIndex: 100 }}>
                <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 10 }}>Export Settings</div>

                <div style={{ marginBottom: 12 }}>
                  <div style={{ fontSize: 11, color: 'var(--nx-text2)', marginBottom: 6, fontWeight: 600 }}>Export Type</div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                    {[
                      { val: 'internal', label: '🔒 Internal', sub: 'Shows costs & margins' },
                      { val: 'customer', label: '📤 Customer', sub: 'Sell prices only' },
                    ].map(opt => (
                      <button key={opt.val} onClick={() => setPdfMode(opt.val as 'internal' | 'customer')} style={{
                        padding: '8px 10px', borderRadius: 'var(--radius-md)', cursor: 'pointer',
                        border: `1.5px solid ${pdfMode === opt.val ? 'var(--nx-accent)' : 'var(--nx-border2)'}`,
                        background: pdfMode === opt.val ? 'var(--nx-accent-dim)' : 'var(--nx-surface2)',
                        fontFamily: 'var(--nx-font)', textAlign: 'left',
                      }}>
                        <div style={{ fontSize: 12, fontWeight: 600, color: pdfMode === opt.val ? 'var(--nx-accent)' : 'var(--nx-text)' }}>{opt.label}</div>
                        <div style={{ fontSize: 10, color: 'var(--nx-text3)', marginTop: 2 }}>{opt.sub}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div style={{ marginBottom: 12 }}>
                  <div style={{ fontSize: 11, color: 'var(--nx-text2)', marginBottom: 6, fontWeight: 600 }}>Business Name on PDF</div>
                  <input type="text" value={businessName} onChange={e => setBusinessName(e.target.value)} style={{ fontSize: 12, padding: '7px 10px' }} placeholder="Your business name" />
                </div>

                {pdfMode === 'internal' && (
                  <div style={{ marginBottom: 12 }}>
                    <div style={{ fontSize: 11, color: 'var(--nx-text2)', marginBottom: 6, fontWeight: 600 }}>Show in Internal PDF</div>
                    {[
                      { label: 'Cost Prices', val: showCostPrice, set: setShowCostPrice },
                      { label: 'Profit Margins', val: showMargin, set: setShowMargin },
                      { label: 'Stock Levels', val: showStock, set: setShowStock },
                    ].map(opt => (
                      <label key={opt.label} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6, cursor: 'pointer', fontSize: 12 }}>
                        <input type="checkbox" checked={opt.val} onChange={e => opt.set(e.target.checked)} style={{ width: 'auto', accentColor: 'var(--nx-accent)' }} />
                        {opt.label}
                      </label>
                    ))}
                  </div>
                )}

                <button className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', padding: 9 }} onClick={exportPDF}>
                  Generate PDF
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      <div className="card" style={{ marginBottom: '1.25rem' }}>
        <div className="card-body" style={{ paddingTop: '0.875rem', paddingBottom: '0.875rem' }}>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            <input type="text" placeholder="Search products..." value={search} onChange={e => setSearch(e.target.value)} style={{ width: 220, padding: '7px 11px', fontSize: 13 }} />
            <select value={selectedCategory} onChange={e => setSelectedCategory(e.target.value)} style={{ padding: '7px 11px', fontSize: 13 }}>
              {categories.map(c => <option key={c} value={c}>{c === 'all' ? 'All Categories' : c}</option>)}
            </select>
            <div style={{ display: 'flex', gap: 4, marginLeft: 'auto', border: '1px solid var(--nx-border2)', borderRadius: 'var(--radius-md)', overflow: 'hidden' }}>
              {(['grid', 'table'] as const).map(m => (
                <button key={m} onClick={() => setViewMode(m)} style={{
                  padding: '5px 12px', fontSize: 12, cursor: 'pointer',
                  background: viewMode === m ? 'var(--nx-accent)' : 'var(--nx-surface)',
                  color: viewMode === m ? 'white' : 'var(--nx-text2)',
                  border: 'none', fontFamily: 'var(--nx-font)', textTransform: 'capitalize',
                }}>{m}</button>
              ))}
            </div>
          </div>
          <div style={{ marginTop: 10, fontSize: 12, color: 'var(--nx-text2)' }}>
            {filtered.length} products · {new Set(filtered.map(i => i.category)).size} categories
            · Retail value: {fmt(filtered.reduce((s, i) => s + i.sellPrice * i.quantity, 0))}
          </div>
        </div>
      </div>

      {viewMode === 'grid' && (
        <div>
          {displayGroups.map(group => (
            <div key={group.category} style={{ marginBottom: '1.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: '0.75rem', paddingBottom: '0.5rem', borderBottom: '2px solid var(--nx-accent)' }}>
                <h2 style={{ fontSize: 16, fontWeight: 700 }}>{group.category}</h2>
                <span style={{ fontSize: 12, background: 'var(--nx-accent-dim)', color: 'var(--nx-accent)', padding: '2px 10px', borderRadius: 20, fontWeight: 600 }}>
                  {group.items.length} items
                </span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 12 }}>
                {group.items.map(item => {
                  const margin = ((item.sellPrice - item.costPrice) / item.costPrice * 100).toFixed(0)
                  const stockStatus = item.quantity === 0
                    ? { color: 'var(--nx-red)', bg: 'var(--nx-red-dim)' }
                    : item.quantity <= item.reorderLevel
                    ? { color: 'var(--nx-amber)', bg: 'var(--nx-amber-dim)' }
                    : { color: 'var(--nx-green)', bg: 'var(--nx-green-dim)' }
                  return (
                    <div key={item.id} className="card">
                      <div style={{ padding: '0.875rem 1rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                          <div style={{ flex: 1 }}>
                            <div style={{ fontSize: 13, fontWeight: 700, lineHeight: 1.3 }}>{item.name}</div>
                            {item.sku && <div style={{ fontSize: 10, color: 'var(--nx-text3)', fontFamily: 'var(--nx-mono)', marginTop: 2 }}>{item.sku}</div>}
                          </div>
                          <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 20, background: stockStatus.bg, color: stockStatus.color, flexShrink: 0, marginLeft: 6 }}>
                            {item.quantity} {item.unit}
                          </span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                          <div>
                            <div style={{ fontSize: 10, color: 'var(--nx-text3)' }}>Sell Price</div>
                            <div style={{ fontSize: 14, fontWeight: 700, fontFamily: 'var(--nx-mono)', color: 'var(--nx-blue)' }}>{fmt(item.sellPrice)}</div>
                          </div>
                          <div style={{ textAlign: 'right' }}>
                            <div style={{ fontSize: 10, color: 'var(--nx-text3)' }}>Cost · Margin</div>
                            <div style={{ fontSize: 12, color: 'var(--nx-text2)' }}>
                              {fmt(item.costPrice)} · <span style={{ color: parseInt(margin) > 30 ? 'var(--nx-green)' : parseInt(margin) > 15 ? 'var(--nx-amber)' : 'var(--nx-red)', fontWeight: 600 }}>{margin}%</span>
                            </div>
                          </div>
                        </div>
                        <div style={{ height: 3, background: 'var(--nx-surface3)', borderRadius: 2, overflow: 'hidden' }}>
                          <div style={{ height: '100%', width: `${Math.min(100, (item.quantity / (item.reorderLevel * 3 || 1)) * 100)}%`, background: stockStatus.color, borderRadius: 2 }} />
                        </div>
                        {item.supplier && <div style={{ fontSize: 10, color: 'var(--nx-text3)', marginTop: 6 }}>Supplier: {item.supplier}</div>}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {viewMode === 'table' && (
        <div className="card">
          <div className="card-header">
            <h3>All Products</h3>
            <span style={{ fontSize: 12, color: 'var(--nx-text2)' }}>{filtered.length} items</span>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table" style={{ minWidth: 700 }}>
              <thead>
                <tr><th>Product</th><th>Category</th><th>SKU</th><th style={{ textAlign: 'right' }}>Cost</th><th style={{ textAlign: 'right' }}>Sell Price</th><th style={{ textAlign: 'right' }}>Margin</th><th style={{ textAlign: 'right' }}>Stock</th><th>Unit</th></tr>
              </thead>
              <tbody>
                {filtered.map(item => {
                  const margin = ((item.sellPrice - item.costPrice) / item.costPrice * 100).toFixed(0)
                  return (
                    <tr key={item.id}>
                      <td>
                        <div style={{ fontWeight: 600, fontSize: 13 }}>{item.name}</div>
                        {item.supplier && <div style={{ fontSize: 11, color: 'var(--nx-text3)' }}>{item.supplier}</div>}
                      </td>
                      <td style={{ fontSize: 12, color: 'var(--nx-text2)' }}>{item.category}</td>
                      <td style={{ fontFamily: 'var(--nx-mono)', fontSize: 11, color: 'var(--nx-text3)' }}>{item.sku || '—'}</td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--nx-mono)', fontSize: 12, color: 'var(--nx-text2)' }}>{fmt(item.costPrice)}</td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--nx-mono)', fontSize: 12, color: 'var(--nx-blue)', fontWeight: 600 }}>{fmt(item.sellPrice)}</td>
                      <td style={{ textAlign: 'right', fontSize: 12, fontWeight: 600, color: parseInt(margin) > 30 ? 'var(--nx-green)' : parseInt(margin) > 15 ? 'var(--nx-amber)' : 'var(--nx-red)' }}>{margin}%</td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--nx-mono)', fontSize: 12, fontWeight: 600, color: item.quantity === 0 ? 'var(--nx-red)' : item.quantity <= item.reorderLevel ? 'var(--nx-amber)' : 'var(--nx-green)' }}>{item.quantity}</td>
                      <td style={{ fontSize: 12, color: 'var(--nx-text2)' }}>{item.unit}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {filtered.length === 0 && (
        <div className="card">
          <div style={{ textAlign: 'center', padding: '4rem', color: 'var(--nx-text3)' }}>
            <div style={{ fontSize: 32, marginBottom: 12 }}>▤</div>
            <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 8 }}>No products found</div>
            <a href="/inventory" className="btn btn-primary">Go to Inventory</a>
          </div>
        </div>
      )}
    </div>
  )
}