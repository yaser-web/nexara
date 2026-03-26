'use client'
import { useEffect, useState, useRef, useCallback } from 'react'
import Link from 'next/link'
import { useAuth } from '@/components/AuthProvider'

const fmt = (n: number) => {
  if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M'
  if (n >= 1000) return (n / 1000).toFixed(0) + 'K'
  return Math.round(n).toLocaleString()
}

type Tab = 'home' | 'log' | 'scan' | 'invoices' | 'more'

interface RecentItem { label: string; sub: string; amount: number; type: string }
interface InventoryItem { id: string; name: string; sku?: string; quantity: number; reorderLevel: number; sellPrice: number; costPrice: number; category: string; unit: string }

/* ── NexEye Scanner ──────────────────────────────────────────────────────── */
function NexEyeScanner() {
  const videoRef  = useRef<HTMLVideoElement>(null)
  const readerRef = useRef<any>(null)
  const [scanning, setScanning]     = useState(false)
  const [error, setError]           = useState('')
  const [result, setResult]         = useState<InventoryItem | null>(null)
  const [notFound, setNotFound]     = useState<string | null>(null)
  const [selling, setSelling]       = useState(false)
  const [sellQty, setSellQty]       = useState(1)
  const [sellDone, setSellDone]     = useState(false)
  const [inventory, setInventory]   = useState<InventoryItem[]>([])
  const [manualCode, setManualCode] = useState('')
  const [loadingLib, setLoadingLib] = useState(false)

  useEffect(() => {
    fetch('/api/inventory').then(r => r.ok ? r.json() : { items: [] }).then(d => setInventory(d.items || [])).catch(() => {})
  }, [])

  const stopScanner = useCallback(() => {
    try { readerRef.current?.reset() } catch {}
    readerRef.current = null
    setScanning(false)
  }, [])

  const lookupBarcode = useCallback((code: string) => {
    stopScanner()
    const found = inventory.find(i => i.sku === code || i.name.toLowerCase() === code.toLowerCase())
    if (found) { setResult(found); setNotFound(null) }
    else        { setNotFound(code); setResult(null) }
  }, [inventory, stopScanner])

  const startScanner = async () => {
    setError(''); setResult(null); setNotFound(null); setSellDone(false); setManualCode(''); setLoadingLib(true)
    try {
      const { BrowserMultiFormatReader } = await import('@zxing/browser')
      setLoadingLib(false)
      const reader = new BrowserMultiFormatReader()
      readerRef.current = reader; setScanning(true)
      const devices = await BrowserMultiFormatReader.listVideoInputDevices()
      const backCam = devices.find(d => /back|rear|environment/i.test(d.label)) || devices[devices.length - 1]
      await reader.decodeFromVideoDevice(backCam?.deviceId || undefined, videoRef.current!, (res, err) => {
        if (res) lookupBarcode(res.getText())
        if (err && err.name !== 'NotFoundException') console.error(err)
      })
    } catch (e: any) {
      setLoadingLib(false); setScanning(false)
      setError(e?.name === 'NotAllowedError' ? 'Camera access denied.' : e?.name === 'NotFoundError' ? 'No camera found.' : 'Could not start scanner.')
    }
  }

  const handleQuickSell = async () => {
    if (!result) return; setSelling(true)
    try {
      await fetch('/api/transactions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'sale', description: `Sale: ${result.name}`, amount: result.sellPrice * sellQty, category: result.category, date: new Date().toISOString() }) })
      await fetch(`/api/inventory/${result.id}/movement`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'out', quantity: sellQty, reason: 'Sale via NexEye' }) })
      setSellDone(true)
    } catch {}
    setSelling(false)
  }

  const reset = () => { stopScanner(); setResult(null); setNotFound(null); setSellDone(false); setSellQty(1); setError(''); setManualCode('') }

  return (
    <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div>
        <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--nx-text)', marginBottom: 4 }}>NexEye Scanner</div>
        <div style={{ fontSize: 13, color: 'var(--nx-text3)' }}>Scan a barcode to instantly look up and sell inventory</div>
      </div>

      {!result && !notFound && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {!scanning ? (
            <>
              <button onClick={startScanner} disabled={loadingLib}
                style={{ width: '100%', padding: '14px', borderRadius: 12, background: 'var(--nx-gradient)', color: 'white', border: 'none', fontSize: 15, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, cursor: 'pointer' }}>
                <svg width="20" height="20" viewBox="0 0 16 16" fill="none" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M1 4V2.5A1.5 1.5 0 0 1 2.5 1H4"/><path d="M12 1h1.5A1.5 1.5 0 0 1 15 2.5V4"/><path d="M15 12v1.5A1.5 1.5 0 0 1 13.5 15H12"/><path d="M4 15H2.5A1.5 1.5 0 0 1 1 13.5V12"/><rect x="4" y="4" width="3" height="3" rx="0.5"/><rect x="9" y="4" width="3" height="3" rx="0.5"/><rect x="4" y="9" width="3" height="3" rx="0.5"/><rect x="9" y="9" width="3" height="3" rx="0.5"/></svg>
                {loadingLib ? 'Loading…' : 'Start Camera Scan'}
              </button>
              <div style={{ textAlign: 'center', fontSize: 12, color: 'var(--nx-text3)' }}>— or enter manually —</div>
            </>
          ) : (
            <div style={{ position: 'relative', borderRadius: 16, overflow: 'hidden', background: '#000' }}>
              <video ref={videoRef} style={{ width: '100%', display: 'block' }} />
              <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}>
                <div style={{ width: 200, height: 120, border: '2px solid rgba(108,99,255,0.8)', borderRadius: 8, boxShadow: '0 0 0 9999px rgba(0,0,0,0.4)' }} />
              </div>
              <button onClick={stopScanner} style={{ position: 'absolute', top: 10, right: 10, background: 'rgba(0,0,0,0.6)', color: 'white', border: 'none', borderRadius: 20, padding: '6px 14px', fontSize: 13, cursor: 'pointer' }}>Cancel</button>
            </div>
          )}
          <div style={{ display: 'flex', gap: 8 }}>
            <input value={manualCode} onChange={e => setManualCode(e.target.value)} onKeyDown={e => e.key === 'Enter' && manualCode.trim() && lookupBarcode(manualCode.trim())}
              placeholder="Barcode or SKU…"
              style={{ flex: 1, padding: '11px 14px', borderRadius: 10, border: '1px solid var(--nx-border)', background: 'var(--nx-surface)', fontSize: 14, color: 'var(--nx-text)', fontFamily: 'var(--nx-font)' }} />
            <button onClick={() => manualCode.trim() && lookupBarcode(manualCode.trim())}
              style={{ padding: '11px 18px', borderRadius: 10, background: 'var(--nx-accent)', color: 'white', border: 'none', fontSize: 14, fontWeight: 700, cursor: 'pointer' }}>Go</button>
          </div>
          {error && <div style={{ padding: 12, background: 'var(--nx-red-dim)', borderRadius: 10, fontSize: 13, color: 'var(--nx-red)' }}>{error}</div>}
        </div>
      )}

      {result && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ background: 'var(--nx-surface)', border: '1px solid var(--nx-border)', borderRadius: 16, padding: 16 }}>
            <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--nx-text)', marginBottom: 4 }}>{result.name}</div>
            <div style={{ fontSize: 12, color: 'var(--nx-text3)', marginBottom: 16 }}>{result.category}{result.sku ? ` · ${result.sku}` : ''}</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 10, marginBottom: 16 }}>
              {[
                { label: 'In Stock',   value: `${result.quantity} ${result.unit}`, color: result.quantity <= result.reorderLevel ? 'var(--nx-red)' : 'var(--nx-green)' },
                { label: 'Sell Price', value: `TZS ${fmt(result.sellPrice)}`,      color: 'var(--nx-accent)' },
                { label: 'Cost',       value: `TZS ${fmt(result.costPrice)}`,      color: 'var(--nx-text2)' },
              ].map(s => (
                <div key={s.label} style={{ background: 'var(--nx-surface2)', borderRadius: 10, padding: '10px 8px', textAlign: 'center' }}>
                  <div style={{ fontSize: 9, fontWeight: 700, color: 'var(--nx-text3)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 4 }}>{s.label}</div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: s.color }}>{s.value}</div>
                </div>
              ))}
            </div>
            {result.quantity <= result.reorderLevel && (
              <div style={{ padding: '8px 12px', background: 'var(--nx-red-dim)', borderRadius: 8, fontSize: 12, color: 'var(--nx-red)', marginBottom: 12 }}>⚠ Low stock — only {result.quantity} {result.unit} left</div>
            )}
            {!sellDone ? (
              <>
                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--nx-text3)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 10 }}>Quick Sell</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
                  <button onClick={() => setSellQty(q => Math.max(1, q - 1))} style={{ width: 40, height: 40, borderRadius: 10, border: '1px solid var(--nx-border)', background: 'var(--nx-surface2)', fontSize: 20, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>−</button>
                  <div style={{ flex: 1, textAlign: 'center', fontSize: 18, fontWeight: 700, color: 'var(--nx-text)' }}>{sellQty} {result.unit}</div>
                  <button onClick={() => setSellQty(q => Math.min(result.quantity, q + 1))} style={{ width: 40, height: 40, borderRadius: 10, border: '1px solid var(--nx-border)', background: 'var(--nx-surface2)', fontSize: 20, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>+</button>
                </div>
                <div style={{ textAlign: 'center', fontSize: 13, color: 'var(--nx-text3)', marginBottom: 12 }}>Total: <strong style={{ color: 'var(--nx-accent)', fontSize: 16 }}>TZS {fmt(result.sellPrice * sellQty)}</strong></div>
                <button onClick={handleQuickSell} disabled={selling || result.quantity === 0}
                  style={{ width: '100%', padding: 14, borderRadius: 12, background: result.quantity === 0 ? 'var(--nx-surface3)' : 'var(--nx-gradient)', color: result.quantity === 0 ? 'var(--nx-text3)' : 'white', border: 'none', fontSize: 15, fontWeight: 700, cursor: result.quantity === 0 ? 'not-allowed' : 'pointer' }}>
                  {selling ? 'Processing…' : result.quantity === 0 ? 'Out of Stock' : `Sell · TZS ${fmt(result.sellPrice * sellQty)}`}
                </button>
              </>
            ) : (
              <div style={{ padding: 16, background: 'var(--nx-green-dim)', borderRadius: 12, textAlign: 'center' }}>
                <div style={{ fontSize: 24, marginBottom: 4 }}>✓</div>
                <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--nx-green)' }}>Sale recorded!</div>
                <div style={{ fontSize: 13, color: 'var(--nx-text3)' }}>TZS {fmt(result.sellPrice * sellQty)}</div>
              </div>
            )}
          </div>
          <button onClick={reset} style={{ padding: '12px', borderRadius: 12, border: '1px solid var(--nx-border)', background: 'var(--nx-surface)', fontSize: 14, fontWeight: 600, color: 'var(--nx-text2)', cursor: 'pointer' }}>Scan Another</button>
        </div>
      )}

      {notFound && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ background: 'var(--nx-surface)', border: '1px solid var(--nx-border)', borderRadius: 16, padding: 20, textAlign: 'center' }}>
            <div style={{ fontSize: 32, marginBottom: 8 }}>🔍</div>
            <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--nx-text)', marginBottom: 4 }}>Not found</div>
            <div style={{ fontSize: 13, color: 'var(--nx-text3)', marginBottom: 16, fontFamily: 'var(--nx-mono)' }}>{notFound}</div>
            <a href={`/inventory?action=add&sku=${encodeURIComponent(notFound)}`}
              style={{ display: 'block', padding: '12px', borderRadius: 12, background: 'var(--nx-gradient)', color: 'white', fontSize: 14, fontWeight: 700, textDecoration: 'none' }}>
              Add to Inventory
            </a>
          </div>
          <button onClick={reset} style={{ padding: '12px', borderRadius: 12, border: '1px solid var(--nx-border)', background: 'var(--nx-surface)', fontSize: 14, fontWeight: 600, color: 'var(--nx-text2)', cursor: 'pointer' }}>Scan Another</button>
        </div>
      )}
    </div>
  )
}

/* ── Quick Log Form ───────────────────────────────────────────────────────── */
function QuickLog() {
  const [type, setType]         = useState<'sale'|'expense'>('sale')
  const [amount, setAmount]     = useState('')
  const [description, setDesc]  = useState('')
  const [category, setCategory] = useState('')
  const [saving, setSaving]     = useState(false)
  const [done, setDone]         = useState(false)

  const SALE_CATS    = ['Wholesale','Retail','Services','Contract','Export','Other']
  const EXPENSE_CATS = ['Payroll','Rent','Inventory Purchase','Logistics','Utilities','Marketing','Tax','Other']

  const handleSave = async () => {
    if (!amount || !description) return
    setSaving(true)
    try {
      await fetch('/api/transactions', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type, description, amount: parseFloat(amount), category: category || 'Other', date: new Date().toISOString() })
      })
      setDone(true)
      setTimeout(() => { setDone(false); setAmount(''); setDesc(''); setCategory('') }, 2000)
    } catch {}
    setSaving(false)
  }

  if (done) return (
    <div style={{ padding: 32, textAlign: 'center' }}>
      <div style={{ fontSize: 48, marginBottom: 12 }}>✓</div>
      <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--nx-green)' }}>Entry saved!</div>
    </div>
  )

  return (
    <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div>
        <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--nx-text)', marginBottom: 4 }}>Quick Log</div>
        <div style={{ fontSize: 13, color: 'var(--nx-text3)' }}>Record a sale or expense in seconds</div>
      </div>

      {/* Type toggle */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        {(['sale','expense'] as const).map(t => (
          <button key={t} onClick={() => setType(t)}
            style={{ padding: '12px', borderRadius: 12, border: `2px solid ${type === t ? (t === 'sale' ? '#10B981' : '#EF4444') : 'var(--nx-border)'}`, background: type === t ? (t === 'sale' ? 'rgba(16,185,129,0.08)' : 'rgba(239,68,68,0.08)') : 'var(--nx-surface)', color: type === t ? (t === 'sale' ? '#10B981' : '#EF4444') : 'var(--nx-text3)', fontSize: 14, fontWeight: 700, cursor: 'pointer', textTransform: 'capitalize' }}>
            {t === 'sale' ? '+ Sale' : '− Expense'}
          </button>
        ))}
      </div>

      {/* Amount */}
      <div>
        <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--nx-text3)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>Amount (TZS)</div>
        <input type="number" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0"
          style={{ width: '100%', padding: '14px', borderRadius: 12, border: '1px solid var(--nx-border)', background: 'var(--nx-surface)', fontSize: 20, fontWeight: 700, color: 'var(--nx-text)', fontFamily: 'var(--nx-mono)', boxSizing: 'border-box' }} />
      </div>

      {/* Description */}
      <div>
        <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--nx-text3)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>Description</div>
        <input value={description} onChange={e => setDesc(e.target.value)} placeholder={type === 'sale' ? 'e.g. Mineral water — 10 cases' : 'e.g. TANESCO electricity bill'}
          style={{ width: '100%', padding: '12px 14px', borderRadius: 12, border: '1px solid var(--nx-border)', background: 'var(--nx-surface)', fontSize: 14, color: 'var(--nx-text)', fontFamily: 'var(--nx-font)', boxSizing: 'border-box' }} />
      </div>

      {/* Category */}
      <div>
        <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--nx-text3)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>Category</div>
        <select value={category} onChange={e => setCategory(e.target.value)}
          style={{ width: '100%', padding: '12px 14px', borderRadius: 12, border: '1px solid var(--nx-border)', background: 'var(--nx-surface)', fontSize: 14, color: 'var(--nx-text)', fontFamily: 'var(--nx-font)', boxSizing: 'border-box' }}>
          <option value="">Select category…</option>
          {(type === 'sale' ? SALE_CATS : EXPENSE_CATS).map(c => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      <button onClick={handleSave} disabled={saving || !amount || !description}
        style={{ padding: '15px', borderRadius: 12, background: !amount || !description ? 'var(--nx-surface3)' : type === 'sale' ? 'linear-gradient(135deg,#10B981,#059669)' : 'linear-gradient(135deg,#EF4444,#DC2626)', color: !amount || !description ? 'var(--nx-text3)' : 'white', border: 'none', fontSize: 16, fontWeight: 700, cursor: !amount || !description ? 'not-allowed' : 'pointer' }}>
        {saving ? 'Saving…' : `Save ${type === 'sale' ? 'Sale' : 'Expense'}`}
      </button>
    </div>
  )
}

/* ── More Menu ───────────────────────────────────────────────────────────── */
function MoreMenu() {
  const LINKS = [
    { label: 'Customers',       href: '/customers',       icon: '👤', color: '#5B5FC7' },
    { label: 'Cash Flow',       href: '/cashflow',        icon: '💸', color: '#10B981' },
    { label: 'Debts & Credits', href: '/debts',           icon: '⚖️', color: '#F59E0B' },
    { label: 'Budgets',         href: '/budgets',         icon: '📊', color: '#3B82F6' },
    { label: 'AI Reports',      href: '/reports',         icon: '✦',  color: '#6C63FF' },
    { label: 'Suppliers',       href: '/suppliers',       icon: '🚚', color: '#8B5CF6' },
    { label: 'Purchase Orders', href: '/purchase-orders', icon: '📋', color: '#F59E0B' },
    { label: 'Quotations',      href: '/quotations',      icon: '💬', color: '#3B82F6' },
    { label: 'Sales Targets',   href: '/targets',         icon: '🎯', color: '#EF4444' },
    { label: 'Notifications',   href: '/notifications',   icon: '🔔', color: '#F59E0B' },
    { label: 'Settings',        href: '/settings',        icon: '⚙️', color: '#6B7280' },
    { label: 'Full Dashboard',  href: '/dashboard',       icon: '🖥️', color: '#5B5FC7' },
  ]

  return (
    <div style={{ padding: 16 }}>
      <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--nx-text)', marginBottom: 4 }}>More</div>
      <div style={{ fontSize: 13, color: 'var(--nx-text3)', marginBottom: 20 }}>All modules and settings</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 10 }}>
        {LINKS.map(l => (
          <a key={l.href} href={l.href}
            style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, padding: '16px 8px', background: 'var(--nx-surface)', border: '1px solid var(--nx-border)', borderRadius: 14, textDecoration: 'none', cursor: 'pointer' }}>
            <div style={{ width: 44, height: 44, borderRadius: 12, background: `${l.color}15`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20 }}>{l.icon}</div>
            <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--nx-text2)', textAlign: 'center', lineHeight: 1.3 }}>{l.label}</div>
          </a>
        ))}
      </div>
    </div>
  )
}

/* ── Invoices View ───────────────────────────────────────────────────────── */
function InvoicesView() {
  const [invoices, setInvoices] = useState<any[]>([])
  const [loading, setLoading]   = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [customers, setCustomers] = useState<any[]>([])
  const [form, setForm] = useState({ customerName: '', walkIn: '', isCredit: false, items: [{ description: '', quantity: 1, unitPrice: 0 }], taxRate: 0, notes: '' })
  const [saving, setSaving] = useState(false)
  const [done, setDone]     = useState(false)

  useEffect(() => {
    Promise.all([
      fetch('/api/invoices').then(r => r.ok ? r.json() : { invoices: [] }),
      fetch('/api/customers').then(r => r.ok ? r.json() : { customers: [] }),
    ]).then(([inv, cust]) => {
      setInvoices(inv.invoices || [])
      setCustomers(cust.customers || [])
    }).catch(() => {}).finally(() => setLoading(false))
  }, [])

  const subtotal = form.items.reduce((s, i) => s + i.quantity * i.unitPrice, 0)
  const tax      = subtotal * (form.taxRate / 100)
  const total    = subtotal + tax

  const handleCreate = async () => {
    if (!form.customerName && !form.walkIn) return
    setSaving(true)
    try {
      const res = await fetch('/api/invoices', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: form.customerName || form.walkIn,
          isCredit: form.isCredit,
          items: form.items,
          taxRate: form.taxRate,
          notes: form.notes,
          date: new Date().toISOString(),
        })
      })
      if (res.ok) {
        setDone(true)
        const updated = await fetch('/api/invoices').then(r => r.json())
        setInvoices(updated.invoices || [])
        setTimeout(() => { setDone(false); setShowForm(false); setForm({ customerName: '', walkIn: '', isCredit: false, items: [{ description: '', quantity: 1, unitPrice: 0 }], taxRate: 0, notes: '' }) }, 1500)
      }
    } catch {}
    setSaving(false)
  }

  if (showForm) return (
    <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <button onClick={() => setShowForm(false)} style={{ background: 'none', border: 'none', fontSize: 22, cursor: 'pointer', color: 'var(--nx-text3)' }}>←</button>
        <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--nx-text)' }}>New Invoice</div>
      </div>

      {done ? (
        <div style={{ padding: 32, textAlign: 'center' }}>
          <div style={{ fontSize: 48, marginBottom: 8 }}>✓</div>
          <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--nx-green)' }}>Invoice created!</div>
        </div>
      ) : (
        <>
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--nx-text3)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>Customer</div>
            <select value={form.customerName} onChange={e => setForm(f => ({ ...f, customerName: e.target.value }))}
              style={{ width: '100%', padding: '12px', borderRadius: 10, border: '1px solid var(--nx-border)', background: 'var(--nx-surface)', fontSize: 14, color: 'var(--nx-text)', fontFamily: 'var(--nx-font)', boxSizing: 'border-box', marginBottom: 8 }}>
              <option value="">Select customer…</option>
              {customers.map((c: any) => <option key={c.id} value={c.name}>{c.name}</option>)}
            </select>
            <input value={form.walkIn} onChange={e => setForm(f => ({ ...f, walkIn: e.target.value }))} placeholder="Or walk-in customer name"
              style={{ width: '100%', padding: '12px', borderRadius: 10, border: '1px solid var(--nx-border)', background: 'var(--nx-surface)', fontSize: 14, color: 'var(--nx-text)', fontFamily: 'var(--nx-font)', boxSizing: 'border-box' }} />
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14, color: 'var(--nx-text2)', cursor: 'pointer' }}>
            <input type="checkbox" checked={form.isCredit} onChange={e => setForm(f => ({ ...f, isCredit: e.target.checked }))} />
            Credit sale (pay later)
          </label>

          <div>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--nx-text3)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>Items</div>
            {form.items.map((item, idx) => (
              <div key={idx} style={{ display: 'grid', gridTemplateColumns: '1fr 60px 90px 32px', gap: 6, marginBottom: 8, alignItems: 'center' }}>
                <input value={item.description} onChange={e => { const items = [...form.items]; items[idx].description = e.target.value; setForm(f => ({ ...f, items })) }} placeholder="Description"
                  style={{ padding: '10px', borderRadius: 8, border: '1px solid var(--nx-border)', background: 'var(--nx-surface)', fontSize: 13, color: 'var(--nx-text)', fontFamily: 'var(--nx-font)' }} />
                <input type="number" value={item.quantity} onChange={e => { const items = [...form.items]; items[idx].quantity = parseInt(e.target.value) || 1; setForm(f => ({ ...f, items })) }}
                  style={{ padding: '10px', borderRadius: 8, border: '1px solid var(--nx-border)', background: 'var(--nx-surface)', fontSize: 13, color: 'var(--nx-text)', textAlign: 'center' }} />
                <input type="number" value={item.unitPrice || ''} onChange={e => { const items = [...form.items]; items[idx].unitPrice = parseFloat(e.target.value) || 0; setForm(f => ({ ...f, items })) }} placeholder="Price"
                  style={{ padding: '10px', borderRadius: 8, border: '1px solid var(--nx-border)', background: 'var(--nx-surface)', fontSize: 13, color: 'var(--nx-text)' }} />
                <button onClick={() => { const items = form.items.filter((_, i) => i !== idx); setForm(f => ({ ...f, items: items.length ? items : [{ description: '', quantity: 1, unitPrice: 0 }] })) }}
                  style={{ width: 32, height: 32, borderRadius: 8, border: '1px solid var(--nx-border)', background: 'none', fontSize: 16, color: 'var(--nx-red)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>×</button>
              </div>
            ))}
            <button onClick={() => setForm(f => ({ ...f, items: [...f.items, { description: '', quantity: 1, unitPrice: 0 }] }))}
              style={{ padding: '8px 14px', borderRadius: 8, border: '1px dashed var(--nx-border)', background: 'none', fontSize: 13, color: 'var(--nx-accent)', cursor: 'pointer' }}>+ Add Line</button>
          </div>

          <div style={{ background: 'var(--nx-surface2)', borderRadius: 12, padding: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: 'var(--nx-text3)', marginBottom: 4 }}><span>Subtotal</span><span>TZS {fmt(subtotal)}</span></div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: 'var(--nx-text3)', marginBottom: 8 }}><span>Tax ({form.taxRate}%)</span><span>TZS {fmt(tax)}</span></div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 16, fontWeight: 800, color: 'var(--nx-accent)' }}><span>Total</span><span>TZS {fmt(total)}</span></div>
          </div>

          <button onClick={handleCreate} disabled={saving || (!form.customerName && !form.walkIn)}
            style={{ padding: '15px', borderRadius: 12, background: !form.customerName && !form.walkIn ? 'var(--nx-surface3)' : 'var(--nx-gradient)', color: !form.customerName && !form.walkIn ? 'var(--nx-text3)' : 'white', border: 'none', fontSize: 16, fontWeight: 700, cursor: !form.customerName && !form.walkIn ? 'not-allowed' : 'pointer' }}>
            {saving ? 'Creating…' : 'Create Invoice'}
          </button>
        </>
      )}
    </div>
  )

  return (
    <div style={{ padding: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div>
          <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--nx-text)' }}>Invoices</div>
          <div style={{ fontSize: 13, color: 'var(--nx-text3)' }}>Create and track invoices</div>
        </div>
        <button onClick={() => setShowForm(true)}
          style={{ padding: '10px 16px', borderRadius: 12, background: 'var(--nx-gradient)', color: 'white', border: 'none', fontSize: 14, fontWeight: 700, cursor: 'pointer' }}>+ New</button>
      </div>
      {loading ? (
        [1,2,3].map(i => <div key={i} className="nx-skeleton" style={{ height: 64, borderRadius: 12, marginBottom: 8 }} />)
      ) : invoices.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--nx-text3)' }}>
          <div style={{ fontSize: 32, marginBottom: 8 }}>🧾</div>
          <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 8 }}>No invoices yet</div>
          <button onClick={() => setShowForm(true)} style={{ padding: '12px 24px', borderRadius: 12, background: 'var(--nx-gradient)', color: 'white', border: 'none', fontSize: 14, fontWeight: 700, cursor: 'pointer' }}>Create First Invoice</button>
        </div>
      ) : (
        invoices.map((inv: any) => (
          <div key={inv.id} style={{ background: 'var(--nx-surface)', border: '1px solid var(--nx-border)', borderRadius: 12, padding: '14px', marginBottom: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--nx-text)' }}>{inv.customerName || 'Walk-in'}</div>
              <div style={{ fontSize: 11, color: 'var(--nx-text3)' }}>#{inv.invoiceNumber} · {new Date(inv.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}</div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--nx-accent)', fontFamily: 'var(--nx-mono)' }}>TZS {fmt(inv.total)}</div>
              <div style={{ fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: inv.status === 'paid' ? 'var(--nx-green-dim)' : inv.status === 'overdue' ? 'var(--nx-red-dim)' : 'var(--nx-amber-dim)', color: inv.status === 'paid' ? 'var(--nx-green)' : inv.status === 'overdue' ? 'var(--nx-red)' : 'var(--nx-amber)', display: 'inline-block', marginTop: 4 }}>
                {inv.status?.toUpperCase()}
              </div>
            </div>
          </div>
        ))
      )}
    </div>
  )
}

/* ── Main Dashboard ──────────────────────────────────────────────────────── */
export default function MobileDashboard() {
  const { user } = useAuth()
  const [tab, setTab]         = useState<Tab>('home')
  const [stats, setStats]     = useState({ todaySales: 0, outstanding: 0, lowStock: 0, grossProfit: 0, monthRevenue: 0 })
  const [recent, setRecent]   = useState<RecentItem[]>([])
  const [loading, setLoading] = useState(true)
  const [mounted, setMounted] = useState(false)
  const [greeting, setGreeting] = useState('Good day')

  useEffect(() => {
    setMounted(true)
    const h = new Date().getHours()
    setGreeting(h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening')
  }, [])

  useEffect(() => {
    const load = async () => {
      try {
        const [txData, invData, stockData] = await Promise.all([
          fetch('/api/transactions').then(r => r.ok ? r.json() : { transactions: [] }).catch(() => ({ transactions: [] })),
          fetch('/api/invoices').then(r => r.ok ? r.json() : { invoices: [] }).catch(() => ({ invoices: [] })),
          fetch('/api/inventory').then(r => r.ok ? r.json() : { items: [] }).catch(() => ({ items: [] })),
        ])
        const txs = txData.transactions || [], invs = invData.invoices || [], items = stockData.items || []
        const today = new Date().toDateString(), now = new Date()
        const todaySales   = txs.filter((t: any) => t.type === 'sale' && new Date(t.date).toDateString() === today).reduce((s: number, t: any) => s + t.amount, 0)
        const outstanding  = invs.filter((i: any) => i.status !== 'paid' && i.status !== 'cancelled').reduce((s: number, i: any) => s + (i.total - (i.amountPaid || 0)), 0)
        const lowStock     = items.filter((i: any) => i.quantity <= i.reorderLevel).length
        const totalSales   = txs.filter((t: any) => t.type === 'sale').reduce((s: number, t: any) => s + t.amount, 0)
        const totalExp     = txs.filter((t: any) => t.type === 'expense').reduce((s: number, t: any) => s + t.amount, 0)
        const monthRevenue = txs.filter((t: any) => { const d = new Date(t.date); return t.type === 'sale' && d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() }).reduce((s: number, t: any) => s + t.amount, 0)
        setStats({ todaySales, outstanding, lowStock, grossProfit: totalSales - totalExp, monthRevenue })
        setRecent(txs.slice(0, 8).map((t: any) => ({ label: t.description, sub: `${t.type.charAt(0).toUpperCase() + t.type.slice(1)} · ${new Date(t.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}`, amount: t.amount, type: t.type })))
      } catch {}
      setLoading(false)
    }
    load()
  }, [])

  const firstName = mounted && user ? ` ${user.name.split(' ')[0]}` : ''

  const NAV: { id: Tab; label: string; icon: JSX.Element }[] = [
    { id: 'home', label: 'Home', icon: <svg width="22" height="22" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><rect x="1" y="1" width="6" height="6" rx="1.5"/><rect x="9" y="1" width="6" height="6" rx="1.5"/><rect x="1" y="9" width="6" height="6" rx="1.5"/><rect x="9" y="9" width="6" height="6" rx="1.5"/></svg> },
    { id: 'invoices', label: 'Invoices', icon: <svg width="22" height="22" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M9.5 1.5H3.5a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1v-8L9.5 1.5Z"/><path d="M9.5 1.5V5.5h4"/><line x1="5" y1="8.5" x2="11" y2="8.5"/></svg> },
    { id: 'log', label: 'Log', icon: <svg width="22" height="22" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M8 2v12M2 8h12"/></svg> },
    { id: 'scan', label: 'NexEye', icon: <svg width="22" height="22" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M1 4V2.5A1.5 1.5 0 0 1 2.5 1H4"/><path d="M12 1h1.5A1.5 1.5 0 0 1 15 2.5V4"/><path d="M15 12v1.5A1.5 1.5 0 0 1 13.5 15H12"/><path d="M4 15H2.5A1.5 1.5 0 0 1 1 13.5V12"/><line x1="1" y1="8" x2="15" y2="8"/></svg> },
    { id: 'more', label: 'More', icon: <svg width="22" height="22" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><line x1="2" y1="4" x2="14" y2="4"/><line x1="2" y1="8" x2="14" y2="8"/><line x1="2" y1="12" x2="14" y2="12"/></svg> },
  ]

  return (
    <div style={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column', background: 'var(--nx-bg)', fontFamily: 'var(--nx-font)' }}>

      {/* TOP BAR */}
      <header style={{ position: 'sticky', top: 0, zIndex: 100, background: 'var(--nx-surface)', borderBottom: '1px solid var(--nx-border)', padding: '10px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <div style={{ fontSize: 11, color: 'var(--nx-text3)', fontWeight: 500 }}>Nexara OS</div>
          <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--nx-text)' }}>Operations Control</div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button onClick={() => setTab('log')} style={{ padding: '8px 14px', borderRadius: 20, background: 'var(--nx-gradient)', color: 'white', border: 'none', fontSize: 13, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}>
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round"><line x1="6" y1="1" x2="6" y2="11"/><line x1="1" y1="6" x2="11" y2="6"/></svg>
            Log
          </button>
          <div suppressHydrationWarning style={{ width: 34, height: 34, borderRadius: '50%', background: 'var(--nx-gradient)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, fontWeight: 800, color: 'white' }}>
            {mounted && user ? user.name.charAt(0).toUpperCase() : ''}
          </div>
        </div>
      </header>

      {/* CONTENT */}
      <main style={{ flex: 1, overflowY: 'auto', paddingBottom: 'calc(64px + env(safe-area-inset-bottom))' }}>

        {tab === 'home' && (
          <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 20 }}>

            {/* Greeting */}
            <div>
              <h1 style={{ fontSize: 24, fontWeight: 800, letterSpacing: '-0.5px', color: 'var(--nx-text)', margin: 0, marginBottom: 4 }}>Business Overview</h1>
              <p style={{ fontSize: 13, color: 'var(--nx-text2)', margin: 0 }} suppressHydrationWarning>{greeting}{firstName} — here's your snapshot</p>
            </div>

            {/* Stats 2-col */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              {[
                { label: "Today's Sales",  value: `TZS ${fmt(stats.todaySales)}`,   color: '#10B981', bg: 'rgba(16,185,129,0.08)' },
                { label: 'Outstanding',    value: `TZS ${fmt(stats.outstanding)}`,  color: '#3B82F6', bg: 'rgba(59,130,246,0.08)' },
                { label: 'Monthly Rev.',   value: `TZS ${fmt(stats.monthRevenue)}`, color: '#5B5FC7', bg: 'rgba(91,95,199,0.08)'  },
                { label: 'Gross Profit',   value: `TZS ${fmt(stats.grossProfit)}`,  color: stats.grossProfit >= 0 ? '#10B981' : '#EF4444', bg: 'rgba(16,185,129,0.08)' },
              ].map((m, i) => (
                <div key={i} style={{ background: 'var(--nx-surface)', border: '1px solid var(--nx-border)', borderRadius: 14, padding: '14px' }}>
                  <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--nx-text3)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>{m.label}</div>
                  <div style={{ fontSize: 16, fontWeight: 800, color: m.color, fontFamily: 'var(--nx-mono)' }}>{loading ? '—' : m.value}</div>
                </div>
              ))}
            </div>

            {/* Low stock alert */}
            {!loading && stats.lowStock > 0 && (
              <div style={{ padding: '12px 14px', background: 'var(--nx-red-dim)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 12, display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: 18 }}>⚠️</span>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--nx-red)' }}>{stats.lowStock} item{stats.lowStock !== 1 ? 's' : ''} low on stock</div>
                  <div style={{ fontSize: 11, color: 'var(--nx-text3)' }}>Tap NexEye to scan and reorder</div>
                </div>
              </div>
            )}

            {/* Quick actions */}
            <div>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--nx-text3)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 10 }}>Quick Actions</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 8 }}>
                {[
                  { label: 'New Sale',  color: '#10B981', bg: 'rgba(16,185,129,0.1)',  onClick: () => setTab('log'),      icon: '+' },
                  { label: 'Invoice',   color: '#5B5FC7', bg: 'rgba(91,95,199,0.1)',   onClick: () => setTab('invoices'), icon: '▤' },
                  { label: 'NexEye',    color: '#6C63FF', bg: 'rgba(108,99,255,0.1)',  onClick: () => setTab('scan'),     icon: '⊡' },
                  { label: 'Expense',   color: '#EF4444', bg: 'rgba(239,68,68,0.1)',   onClick: () => setTab('log'),      icon: '−' },
                ].map(a => (
                  <button key={a.label} onClick={a.onClick}
                    style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, padding: '12px 4px', background: 'var(--nx-surface)', border: '1px solid var(--nx-border)', borderRadius: 14, cursor: 'pointer' }}>
                    <div style={{ width: 40, height: 40, borderRadius: 11, background: a.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, color: a.color, fontWeight: 700 }}>{a.icon}</div>
                    <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--nx-text2)' }}>{a.label}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Recent Activity */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--nx-text)' }}>Recent Activity</div>
              </div>
              <div style={{ background: 'var(--nx-surface)', border: '1px solid var(--nx-border)', borderRadius: 14, overflow: 'hidden' }}>
                {loading ? (
                  [1,2,3].map(i => (
                    <div key={i} style={{ display: 'flex', gap: 12, padding: '12px 14px', borderBottom: '1px solid var(--nx-border)', alignItems: 'center' }}>
                      <div className="nx-skeleton" style={{ width: 8, height: 8, borderRadius: '50%', flexShrink: 0 }} />
                      <div style={{ flex: 1 }}>
                        <div className="nx-skeleton" style={{ width: '55%', height: 12, marginBottom: 4, borderRadius: 4 }} />
                        <div className="nx-skeleton" style={{ width: '35%', height: 10, borderRadius: 4 }} />
                      </div>
                      <div className="nx-skeleton" style={{ width: 65, height: 12, borderRadius: 4 }} />
                    </div>
                  ))
                ) : recent.length === 0 ? (
                  <div style={{ padding: '28px', textAlign: 'center', color: 'var(--nx-text3)', fontSize: 13 }}>
                    No activity yet — tap Log to record your first entry
                  </div>
                ) : (
                  recent.map((item, i) => (
                    <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '11px 14px', borderBottom: i < recent.length - 1 ? '1px solid var(--nx-border)' : 'none' }}>
                      <div style={{ width: 8, height: 8, borderRadius: '50%', flexShrink: 0, background: item.type === 'sale' ? '#10B981' : item.type === 'expense' ? '#EF4444' : '#F59E0B' }} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--nx-text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.label}</div>
                        <div style={{ fontSize: 10, color: 'var(--nx-text3)' }}>{item.sub}</div>
                      </div>
                      <div style={{ fontSize: 13, fontWeight: 700, fontFamily: 'var(--nx-mono)', color: item.type === 'sale' ? '#10B981' : '#EF4444', flexShrink: 0 }}>
                        {item.type === 'sale' ? '+' : '−'}TZS {fmt(item.amount)}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

          </div>
        )}

        {tab === 'log'      && <QuickLog />}
        {tab === 'scan'     && <NexEyeScanner />}
        {tab === 'invoices' && <InvoicesView />}
        {tab === 'more'     && <MoreMenu />}

      </main>

      {/* BOTTOM NAV */}
      <nav style={{ position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 200, background: 'var(--nx-surface)', borderTop: '1px solid var(--nx-border)', display: 'flex', paddingBottom: 'env(safe-area-inset-bottom)', boxShadow: '0 -2px 12px rgba(0,0,0,0.06)' }}>
        {NAV.map(item => {
          const active = tab === item.id
          return (
            <button key={item.id} onClick={() => setTab(item.id)}
              style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 3, padding: '10px 4px 8px', background: 'none', border: 'none', cursor: 'pointer', color: active ? 'var(--nx-accent)' : 'var(--nx-text3)', transition: 'color 0.15s' }}>
              <div style={{ width: item.id === 'log' ? 44 : 'auto', height: item.id === 'log' ? 44 : 'auto', borderRadius: item.id === 'log' ? '50%' : 0, background: item.id === 'log' ? 'var(--nx-gradient)' : 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', color: item.id === 'log' ? 'white' : 'inherit', marginTop: item.id === 'log' ? -18 : 0, boxShadow: item.id === 'log' ? '0 4px 14px rgba(91,95,199,0.4)' : 'none' }}>
                {item.icon}
              </div>
              <div style={{ fontSize: 10, fontWeight: active ? 700 : 500, letterSpacing: '0.02em' }}>{item.label}</div>
            </button>
          )
        })}
      </nav>

    </div>
  )
}