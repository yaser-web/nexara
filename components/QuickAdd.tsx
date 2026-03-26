'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from './Toast'

type FormType = 'sale' | 'order'

interface SaleForm {
  description: string; amount: string; category: string; counterparty: string; date: string
}
interface OrderForm {
  supplierName: string; itemDescription: string; quantity: string; unitCost: string; expectedDate: string
}
type SaleTouched  = Partial<Record<keyof SaleForm, boolean>>
type OrderTouched = Partial<Record<keyof OrderForm, boolean>>

const SALE_CATEGORIES = ['Retail', 'Wholesale', 'Services', 'Export', 'Online', 'Contract', 'Other']
const defaultSaleForm  = (): SaleForm  => ({ description: '', amount: '', category: 'Retail', counterparty: '', date: new Date().toISOString().split('T')[0] })
const defaultOrderForm = (): OrderForm => ({ supplierName: '', itemDescription: '', quantity: '1', unitCost: '', expectedDate: '' })

const labelStyle: React.CSSProperties = { display: 'block', fontSize: 10, fontWeight: 700, color: 'var(--nx-text3)', marginBottom: 5, textTransform: 'uppercase', letterSpacing: '0.09em', fontFamily: 'var(--nx-font)' }

function inputStyle(hasError: boolean): React.CSSProperties {
  return { width: '100%', padding: '9px 12px', fontSize: 13, fontFamily: 'var(--nx-font)', background: 'var(--nx-surface2)', border: hasError ? '1px solid rgba(244,63,94,0.50)' : '1px solid var(--nx-border2)', borderRadius: 9, color: 'var(--nx-text)', outline: 'none', transition: 'border-color 0.15s, box-shadow 0.15s', boxSizing: 'border-box', boxShadow: hasError ? '0 0 0 3px rgba(244,63,94,0.08)' : 'none' }
}

function fmtAmount(v: string): string { const n = parseFloat(v); return isNaN(n) ? v : n.toLocaleString() }

export default function QuickAdd() {
  const [open, setOpen]       = useState(false)
  const [type, setType]       = useState<FormType | null>(null)
  const [saving, setSaving]   = useState(false)
  const [saleForm, setSaleForm]   = useState<SaleForm>(defaultSaleForm())
  const [orderForm, setOrderForm] = useState<OrderForm>(defaultOrderForm())
  const [saleTouched, setSaleTouched]   = useState<SaleTouched>({})
  const [orderTouched, setOrderTouched] = useState<OrderTouched>({})
  const saleFirstRef  = useRef<HTMLInputElement>(null)
  const orderFirstRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (type === 'sale')  { const t = setTimeout(() => saleFirstRef.current?.focus(),  60); return () => clearTimeout(t) }
    if (type === 'order') { const t = setTimeout(() => orderFirstRef.current?.focus(), 60); return () => clearTimeout(t) }
  }, [type])

  const closePanel = useCallback(() => {
    setOpen(false); setType(null); setSaving(false)
    setSaleForm(defaultSaleForm()); setOrderForm(defaultOrderForm())
    setSaleTouched({}); setOrderTouched({})
  }, [])

  // Listen for nexara:quickadd event (dispatched by TopBar Quick Add button)
  useEffect(() => {
    const handler = () => { setOpen(true) }
    window.addEventListener('nexara:quickadd', handler)
    return () => window.removeEventListener('nexara:quickadd', handler)
  }, [])

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (!open) {
        if (e.key === 'q' || e.key === 'Q') {
          const tag = (document.activeElement as HTMLElement)?.tagName
          if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') setOpen(true)
        }
        return
      }
      if (e.key === 'Escape') {
        e.preventDefault()
        if (type !== null) { setType(null); setSaleTouched({}); setOrderTouched({}) }
        else closePanel()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [open, type, closePanel])

  const saleValid = !!(saleForm.description.trim() && saleForm.amount)
  const saleDescriptionError = saleTouched.description && !saleForm.description.trim()
  const saleAmountError      = saleTouched.amount && !saleForm.amount
  const orderValid = !!(orderForm.supplierName.trim() && orderForm.itemDescription.trim() && orderForm.unitCost)
  const orderSupplierError = orderTouched.supplierName    && !orderForm.supplierName.trim()
  const orderItemError     = orderTouched.itemDescription && !orderForm.itemDescription.trim()
  const orderCostError     = orderTouched.unitCost        && !orderForm.unitCost

  const saveSale = async () => {
    setSaleTouched({ description: true, amount: true })
    if (!saleValid) return
    setSaving(true)
    try {
      const res = await fetch('/api/transactions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'sale', description: saleForm.description, amount: parseFloat(saleForm.amount), category: saleForm.category, date: saleForm.date, counterparty: saleForm.counterparty || undefined }) })
      if (!res.ok) throw new Error()
      toast.success(`Sale recorded — TZS ${fmtAmount(saleForm.amount)}`)
      setTimeout(() => closePanel(), 800)
    } catch { toast.error('Failed to save. Please try again.'); setSaving(false) }
  }

  const saveOrder = async () => {
    setOrderTouched({ supplierName: true, itemDescription: true, unitCost: true })
    if (!orderValid) return
    setSaving(true)
    const qty = parseFloat(orderForm.quantity) || 1
    const cost = parseFloat(orderForm.unitCost) || 0
    try {
      const res = await fetch('/api/purchase-orders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ supplierName: orderForm.supplierName, expectedDate: orderForm.expectedDate || undefined, items: [{ description: orderForm.itemDescription, quantity: qty, unitCost: cost, total: qty * cost }] }) })
      if (!res.ok) throw new Error()
      toast.success(`Purchase order created — ${orderForm.supplierName}`)
      setTimeout(() => closePanel(), 800)
    } catch { toast.error('Failed to create order. Please try again.'); setSaving(false) }
  }

  const saleFocusStyle:  React.CSSProperties = { borderColor: 'var(--nx-accent)',         boxShadow: '0 0 0 3px var(--nx-accent-dim)' }
  const orderFocusStyle: React.CSSProperties = { borderColor: 'rgba(245,158,11,0.4)',      boxShadow: '0 0 0 3px rgba(245,158,11,0.07)' }
  const clearFocusStyle: React.CSSProperties = { borderColor: 'var(--nx-border2)',         boxShadow: 'none' }
  function applyFocus(e: React.FocusEvent<HTMLInputElement | HTMLSelectElement>, style: React.CSSProperties) { Object.assign(e.currentTarget.style, style) }
  function clearFocus (e: React.FocusEvent<HTMLInputElement | HTMLSelectElement>) { Object.assign(e.currentTarget.style, clearFocusStyle) }

  const panelStyle: React.CSSProperties = { position: 'fixed', bottom: 86, right: 24, width: 364, background: 'var(--nx-surface)', backdropFilter: 'blur(24px)', WebkitBackdropFilter: 'blur(24px)', border: '1px solid var(--nx-border2)', borderRadius: 18, boxShadow: 'var(--nx-shadow-lg)', zIndex: 999, overflow: 'hidden' }
  const orderTotal = orderForm.quantity && orderForm.unitCost ? Math.round(parseFloat(orderForm.quantity) * parseFloat(orderForm.unitCost)) : null

  return (
    <>
      {open && <div onClick={closePanel} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(3px)', WebkitBackdropFilter: 'blur(3px)', zIndex: 998, animation: 'nxFadeIn 0.18s ease both' }} />}

      {open && (
        <div style={panelStyle} className="nx-quickadd-panel">
          <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--nx-border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'var(--nx-surface2)' }}>
            <div style={{ fontWeight: 700, fontSize: 13, color: 'var(--nx-text)', letterSpacing: '-0.01em', fontFamily: 'var(--nx-font)' }}>Quick Add</div>
            <button onClick={closePanel} style={{ background: 'var(--nx-surface2)', border: '1px solid var(--nx-border)', borderRadius: 8, cursor: 'pointer', width: 26, height: 26, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--nx-text3)', fontSize: 16, lineHeight: 1, transition: 'background 0.15s, color 0.15s' }} onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = 'var(--nx-border)'; (e.currentTarget as HTMLButtonElement).style.color = 'var(--nx-text)' }} onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = 'var(--nx-surface2)'; (e.currentTarget as HTMLButtonElement).style.color = 'var(--nx-text3)' }} aria-label="Close Quick Add">×</button>
          </div>

          {!type && (
            <div style={{ padding: '14px' }}>
              <div style={{ fontSize: 11, color: 'var(--nx-text3)', marginBottom: 12, fontFamily: 'var(--nx-font)', letterSpacing: '0.02em' }}>What would you like to add?</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <button onClick={() => setType('sale')} style={{ padding: '16px 14px', borderRadius: 13, border: '1px solid rgba(16,185,129,0.25)', background: 'rgba(16,185,129,0.07)', color: '#10B981', cursor: 'pointer', fontFamily: 'var(--nx-font)', textAlign: 'left', transition: 'all 0.18s' }} onMouseEnter={e => { const el = e.currentTarget as HTMLButtonElement; el.style.transform = 'translateY(-2px)'; el.style.boxShadow = '0 6px 24px rgba(16,185,129,0.2)'; el.style.background = 'rgba(16,185,129,0.11)' }} onMouseLeave={e => { const el = e.currentTarget as HTMLButtonElement; el.style.transform = 'translateY(0)'; el.style.boxShadow = 'none'; el.style.background = 'rgba(16,185,129,0.07)' }}>
                  <div style={{ marginBottom: 10 }}><svg width="22" height="22" viewBox="0 0 22 22" fill="none"><circle cx="11" cy="11" r="9" stroke="rgba(16,185,129,0.7)" strokeWidth="1.5"/><path d="M11 7v8M7 11h8" stroke="#10B981" strokeWidth="2" strokeLinecap="round"/></svg></div>
                  <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 3 }}>Quick Sale</div>
                  <div style={{ fontSize: 10, opacity: 0.65 }}>Log a sale instantly</div>
                </button>
                <button onClick={() => setType('order')} style={{ padding: '16px 14px', borderRadius: 13, border: '1px solid rgba(245,158,11,0.25)', background: 'rgba(245,158,11,0.07)', color: '#F59E0B', cursor: 'pointer', fontFamily: 'var(--nx-font)', textAlign: 'left', transition: 'all 0.18s' }} onMouseEnter={e => { const el = e.currentTarget as HTMLButtonElement; el.style.transform = 'translateY(-2px)'; el.style.boxShadow = '0 6px 24px rgba(245,158,11,0.2)'; el.style.background = 'rgba(245,158,11,0.11)' }} onMouseLeave={e => { const el = e.currentTarget as HTMLButtonElement; el.style.transform = 'translateY(0)'; el.style.boxShadow = 'none'; el.style.background = 'rgba(245,158,11,0.07)' }}>
                  <div style={{ marginBottom: 10 }}><svg width="22" height="22" viewBox="0 0 22 22" fill="none"><rect x="4" y="4" width="14" height="14" rx="3" stroke="rgba(245,158,11,0.7)" strokeWidth="1.5"/><path d="M11 8v6M8 12l3 3 3-3" stroke="#F59E0B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg></div>
                  <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 3 }}>Quick Order</div>
                  <div style={{ fontSize: 10, opacity: 0.65 }}>Create purchase order</div>
                </button>
              </div>
            </div>
          )}

          {type === 'sale' && (
            <div style={{ padding: '14px' }}>
              <button onClick={() => { setType(null); setSaleTouched({}) }} disabled={saving} style={{ background: 'none', border: 'none', cursor: saving ? 'default' : 'pointer', fontSize: 12, color: 'var(--nx-accent)', marginBottom: 12, padding: 0, fontFamily: 'var(--nx-font)', fontWeight: 600, opacity: saving ? 0.5 : 1 }}>← Back</button>
              <div style={{ fontSize: 13, fontWeight: 700, color: '#10B981', marginBottom: 12, fontFamily: 'var(--nx-font)', display: 'flex', alignItems: 'center', gap: 6 }}>Quick Sale</div>
              <div style={{ marginBottom: 10 }}>
                <label style={labelStyle}>Description *</label>
                <input ref={saleFirstRef} style={inputStyle(!!saleDescriptionError)} type="text" placeholder="What was sold?" value={saleForm.description} disabled={saving} onChange={e => setSaleForm(f => ({ ...f, description: e.target.value }))} onBlur={e => { setSaleTouched(t => ({ ...t, description: true })); clearFocus(e) }} onFocus={e => applyFocus(e, saleFocusStyle)} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur() }} />
                {saleDescriptionError && <div className="nx-field-error">Required</div>}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 10 }}>
                <div>
                  <label style={labelStyle}>Amount (TZS) *</label>
                  <input style={inputStyle(!!saleAmountError)} type="number" placeholder="0" value={saleForm.amount} disabled={saving} onChange={e => setSaleForm(f => ({ ...f, amount: e.target.value }))} onBlur={e => { setSaleTouched(t => ({ ...t, amount: true })); clearFocus(e) }} onFocus={e => applyFocus(e, saleFocusStyle)} />
                  {saleAmountError && <div className="nx-field-error">Required</div>}
                </div>
                <div>
                  <label style={labelStyle}>Date</label>
                  <input style={inputStyle(false)} type="date" value={saleForm.date} disabled={saving} onChange={e => setSaleForm(f => ({ ...f, date: e.target.value }))} onFocus={e => applyFocus(e, saleFocusStyle)} onBlur={clearFocus} />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 14 }}>
                <div>
                  <label style={labelStyle}>Category</label>
                  <select style={inputStyle(false)} value={saleForm.category} disabled={saving} onChange={e => setSaleForm(f => ({ ...f, category: e.target.value }))} onFocus={e => applyFocus(e, saleFocusStyle)} onBlur={clearFocus}>{SALE_CATEGORIES.map(c => <option key={c}>{c}</option>)}</select>
                </div>
                <div>
                  <label style={labelStyle}>Customer</label>
                  <input style={inputStyle(false)} type="text" placeholder="Optional" value={saleForm.counterparty} disabled={saving} onChange={e => setSaleForm(f => ({ ...f, counterparty: e.target.value }))} onFocus={e => applyFocus(e, saleFocusStyle)} onBlur={clearFocus} onKeyDown={e => { if (e.key === 'Enter') saveSale() }} />
                </div>
              </div>
              <button onClick={saveSale} disabled={saving} style={{ width: '100%', padding: '10px', border: 'none', borderRadius: 9, background: saving ? 'rgba(16,185,129,0.6)' : saleValid ? 'linear-gradient(135deg, #10B981, #059669)' : 'var(--nx-surface2)', color: saleValid || saving ? 'white' : 'var(--nx-text3)', fontFamily: 'var(--nx-font)', fontSize: 13, fontWeight: 700, cursor: saving ? 'not-allowed' : 'pointer', transition: 'all 0.18s', boxShadow: saleValid ? '0 4px 16px rgba(16,185,129,0.28)' : 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7 }}>
                {saving ? <><span className="nx-spinner" />Saving…</> : 'Save Sale'}
              </button>
            </div>
          )}

          {type === 'order' && (
            <div style={{ padding: '14px' }}>
              <button onClick={() => { setType(null); setOrderTouched({}) }} disabled={saving} style={{ background: 'none', border: 'none', cursor: saving ? 'default' : 'pointer', fontSize: 12, color: 'var(--nx-accent)', marginBottom: 12, padding: 0, fontFamily: 'var(--nx-font)', fontWeight: 600, opacity: saving ? 0.5 : 1 }}>← Back</button>
              <div style={{ fontSize: 13, fontWeight: 700, color: '#F59E0B', marginBottom: 12, fontFamily: 'var(--nx-font)', display: 'flex', alignItems: 'center', gap: 6 }}>Quick Purchase Order</div>
              <div style={{ marginBottom: 10 }}>
                <label style={labelStyle}>Supplier Name *</label>
                <input ref={orderFirstRef} style={inputStyle(!!orderSupplierError)} type="text" placeholder="Who are you ordering from?" value={orderForm.supplierName} disabled={saving} onChange={e => setOrderForm(f => ({ ...f, supplierName: e.target.value }))} onBlur={e => { setOrderTouched(t => ({ ...t, supplierName: true })); clearFocus(e) }} onFocus={e => applyFocus(e, orderFocusStyle)} />
                {orderSupplierError && <div className="nx-field-error">Required</div>}
              </div>
              <div style={{ marginBottom: 10 }}>
                <label style={labelStyle}>Item Description *</label>
                <input style={inputStyle(!!orderItemError)} type="text" placeholder="What are you ordering?" value={orderForm.itemDescription} disabled={saving} onChange={e => setOrderForm(f => ({ ...f, itemDescription: e.target.value }))} onBlur={e => { setOrderTouched(t => ({ ...t, itemDescription: true })); clearFocus(e) }} onFocus={e => applyFocus(e, orderFocusStyle)} />
                {orderItemError && <div className="nx-field-error">Required</div>}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 10 }}>
                <div>
                  <label style={labelStyle}>Quantity</label>
                  <input style={inputStyle(false)} type="number" value={orderForm.quantity} disabled={saving} onChange={e => setOrderForm(f => ({ ...f, quantity: e.target.value }))} onFocus={e => applyFocus(e, orderFocusStyle)} onBlur={clearFocus} />
                </div>
                <div>
                  <label style={labelStyle}>Unit Cost (TZS) *</label>
                  <input style={inputStyle(!!orderCostError)} type="number" placeholder="0" value={orderForm.unitCost} disabled={saving} onChange={e => setOrderForm(f => ({ ...f, unitCost: e.target.value }))} onBlur={e => { setOrderTouched(t => ({ ...t, unitCost: true })); clearFocus(e) }} onFocus={e => applyFocus(e, orderFocusStyle)} />
                  {orderCostError && <div className="nx-field-error">Required</div>}
                </div>
              </div>
              {orderTotal !== null && !isNaN(orderTotal) && (
                <div style={{ fontSize: 12, color: '#F59E0B', fontWeight: 700, marginBottom: 10, padding: '6px 10px', background: 'rgba(245,158,11,0.07)', borderRadius: 7, border: '1px solid rgba(245,158,11,0.15)' }}>
                  Total: TZS {orderTotal.toLocaleString()}
                </div>
              )}
              <div style={{ marginBottom: 14 }}>
                <label style={labelStyle}>Expected Delivery</label>
                <input style={inputStyle(false)} type="date" value={orderForm.expectedDate} disabled={saving} onChange={e => setOrderForm(f => ({ ...f, expectedDate: e.target.value }))} onFocus={e => applyFocus(e, orderFocusStyle)} onBlur={clearFocus} onKeyDown={e => { if (e.key === 'Enter') saveOrder() }} />
              </div>
              <button onClick={saveOrder} disabled={saving} style={{ width: '100%', padding: '10px', border: 'none', borderRadius: 9, background: saving ? 'rgba(245,158,11,0.6)' : orderValid ? 'linear-gradient(135deg, #F59E0B, #D97706)' : 'var(--nx-surface2)', color: orderValid || saving ? 'white' : 'var(--nx-text3)', fontFamily: 'var(--nx-font)', fontSize: 13, fontWeight: 700, cursor: saving ? 'not-allowed' : 'pointer', transition: 'all 0.18s', boxShadow: orderValid ? '0 4px 16px rgba(245,158,11,0.25)' : 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7 }}>
                {saving ? <><span className="nx-spinner" />Creating…</> : 'Create Purchase Order'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* ── FAB — hidden on desktop via .nx-quick-add-fab CSS class ──────── */}
      <button
        className="nx-quick-add-fab"
        onClick={() => { setOpen(prev => !prev); setType(null); setSaleTouched({}); setOrderTouched({}) }}
        title="Quick Add (press Q)"
        style={{ position: 'fixed', bottom: 24, right: 24, width: 52, height: 52, borderRadius: '50%', background: open ? 'rgba(255,255,255,0.07)' : 'linear-gradient(135deg, #6C63FF 0%, #8B5CF6 100%)', backdropFilter: open ? 'blur(12px)' : 'none', WebkitBackdropFilter: open ? 'blur(12px)' : 'none', color: 'white', border: open ? '1px solid rgba(255,255,255,0.14)' : '1px solid rgba(255,255,255,0.08)', fontSize: 22, cursor: 'pointer', zIndex: 1000, boxShadow: open ? 'inset 0 1px 0 rgba(255,255,255,0.08)' : '0 4px 24px rgba(108,99,255,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.22s cubic-bezier(0.34,1.56,0.64,1)' }}
        onMouseEnter={e => { if (!open) { (e.currentTarget as HTMLButtonElement).style.boxShadow = '0 6px 32px rgba(108,99,255,0.65)'; (e.currentTarget as HTMLButtonElement).style.transform = 'translateY(-2px) scale(1.04)' } }}
        onMouseLeave={e => { if (!open) { (e.currentTarget as HTMLButtonElement).style.boxShadow = '0 4px 24px rgba(108,99,255,0.5)'; (e.currentTarget as HTMLButtonElement).style.transform = 'translateY(0) scale(1)' } }}
      >
        <span style={{ display: 'inline-block', transform: open ? 'rotate(45deg)' : 'rotate(0deg)', transition: 'transform 0.25s cubic-bezier(0.34,1.56,0.64,1)', fontWeight: 300, lineHeight: 1, fontSize: 26, marginTop: open ? 0 : -1 }}>+</span>
      </button>
    </>
  )
}