'use client'
import { useEffect, useState } from 'react'

/* ── Skeleton shimmer for page-level loading ────────────────────────────────
   Replaces the old full-screen bouncing-icon loader.
   Shows a layout-matching skeleton inside the content area — no shell flicker.
   Usage: if (loading) return <Loading />
   ──────────────────────────────────────────────────────────────────────────── */

const TIPS = [
  'Tip: Press Q to open Quick Add from anywhere',
  'Tip: Use ⌘K to search across all records',
  'Tip: Invoice PDFs pull payment logos automatically',
  'Tip: AI Reports use your real data — not estimates',
  'Tip: Set a budget to track spending vs transactions',
  'Tip: Customer credibility scores update with each invoice',
  'Tip: Stock movements feed directly into profit calculations',
  'Tip: Quotations convert to invoices in one click',
]

interface LoadingProps {
  variant?: 'page' | 'table' | 'card'
}

export default function Loading({ variant = 'page' }: LoadingProps) {
  const [tip, setTip] = useState('')

  useEffect(() => {
    setTip(TIPS[Math.floor(Math.random() * TIPS.length)])
  }, [])

  if (variant === 'table') return <SkeletonTable />
  if (variant === 'card')  return <SkeletonCards />
  return <SkeletonPage tip={tip} />
}

/* ── Full page skeleton ─────────────────────────────────────────────────── */
function SkeletonPage({ tip }: { tip: string }) {
  return (
    <div style={{ animation: 'nx-fade-in 0.25s ease both' }}>
      {/* Page header skeleton */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <div>
          <div className="nx-skeleton" style={{ width: 200, height: 26, marginBottom: 8 }} />
          <div className="nx-skeleton" style={{ width: 320, height: 14 }} />
        </div>
        <div className="nx-skeleton" style={{ width: 120, height: 36, borderRadius: 8 }} />
      </div>

      {/* Metric cards skeleton */}
      <div className="metric-grid" style={{ marginBottom: '1.25rem' }}>
        {[1,2,3,4].map(i => (
          <div key={i} className="metric-card" style={{ padding: '1.25rem' }}>
            <div className="nx-skeleton" style={{ width: 100, height: 12, marginBottom: 10 }} />
            <div className="nx-skeleton" style={{ width: 130, height: 28, marginBottom: 8 }} />
            <div className="nx-skeleton" style={{ width: 80, height: 11 }} />
          </div>
        ))}
      </div>

      {/* Tab bar skeleton */}
      <div style={{ display: 'flex', gap: 4, marginBottom: '1.25rem', borderBottom: '1px solid var(--nx-border)', paddingBottom: 0 }}>
        {[1,2,3].map(i => (
          <div key={i} className="nx-skeleton" style={{ width: 90, height: 36, borderRadius: '6px 6px 0 0' }} />
        ))}
      </div>

      {/* Table skeleton */}
      <div className="card">
        <div className="card-header">
          <div className="nx-skeleton" style={{ width: 140, height: 18 }} />
          <div className="nx-skeleton" style={{ width: 180, height: 32, borderRadius: 8 }} />
        </div>
        <SkeletonTable />
      </div>

      {/* Tip */}
      {tip && (
        <div style={{
          marginTop: '1.5rem',
          textAlign: 'center',
          fontSize: 12,
          color: 'var(--nx-text3)',
          fontStyle: 'italic',
          animation: 'nx-fade-in 0.5s 0.3s ease both',
          opacity: 0,
        }}>
          {tip}
        </div>
      )}
    </div>
  )
}

/* ── Table rows skeleton ────────────────────────────────────────────────── */
function SkeletonTable() {
  return (
    <div style={{ padding: '0 1.125rem' }}>
      {/* Header row */}
      <div style={{ display: 'flex', gap: 16, padding: '10px 0', borderBottom: '2px solid var(--nx-border)' }}>
        {[140, 200, 100, 100, 80].map((w, i) => (
          <div key={i} className="nx-skeleton" style={{ width: w, height: 12, flexShrink: 0 }} />
        ))}
      </div>
      {/* Data rows */}
      {[1,2,3,4,5,6,7,8].map(i => (
        <div key={i} style={{ display: 'flex', gap: 16, padding: '12px 0', borderBottom: '1px solid var(--nx-border)', alignItems: 'center' }}>
          <div className="nx-skeleton" style={{ width: 140, height: 13 }} />
          <div className="nx-skeleton" style={{ width: 200, height: 13 }} />
          <div className="nx-skeleton" style={{ width: 100, height: 13 }} />
          <div className="nx-skeleton" style={{ width: 100, height: 13 }} />
          <div className="nx-skeleton" style={{ width: 60, height: 22, borderRadius: 12 }} />
        </div>
      ))}
    </div>
  )
}

/* ── Card grid skeleton ─────────────────────────────────────────────────── */
function SkeletonCards() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '1rem' }}>
      {[1,2,3,4].map(i => (
        <div key={i} className="card" style={{ padding: '1.25rem' }}>
          <div className="nx-skeleton" style={{ width: 120, height: 16, marginBottom: 12 }} />
          <div className="nx-skeleton" style={{ width: '100%', height: 12, marginBottom: 8 }} />
          <div className="nx-skeleton" style={{ width: '80%', height: 12, marginBottom: 16 }} />
          <div className="nx-skeleton" style={{ width: 90, height: 30, borderRadius: 8 }} />
        </div>
      ))}
    </div>
  )
}