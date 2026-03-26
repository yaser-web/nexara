'use client'

// ---------------------------------------------------------------------------
// SkeletonLine — base building block
// ---------------------------------------------------------------------------
export function SkeletonLine({
  width = '100%',
  height = 13,
  delay = '0s',
}: {
  width?: string | number
  height?: number
  delay?: string
}) {
  return (
    <div
      style={{
        width,
        height,
        background: 'linear-gradient(90deg, var(--nx-surface2) 0%, var(--nx-surface3) 40%, var(--nx-surface2) 100%)',
        backgroundSize: '600px 100%',
        borderRadius: 6,
        border: '1px solid var(--nx-border)',
        animation: `nx-shimmer 1.6s ease-in-out infinite`,
        animationDelay: delay,
      }}
    />
  )
}

// ---------------------------------------------------------------------------
// SkeletonCard
// ---------------------------------------------------------------------------
export function SkeletonCard() {
  return (
    <div
      style={{
        padding: '1.25rem',
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        background: 'var(--nx-surface)',
        borderRadius: 12,
        border: '1px solid var(--nx-border)',
      }}
    >
      <SkeletonLine width="40%" height={11} delay="0s" />
      <SkeletonLine width="60%" height={22} delay="0.08s" />
      <SkeletonLine width="30%" height={10} delay="0.16s" />
    </div>
  )
}

// ---------------------------------------------------------------------------
// SkeletonMetrics
// ---------------------------------------------------------------------------
export function SkeletonMetrics() {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(4, minmax(0,1fr))',
        gap: 10,
        marginBottom: '1.25rem',
      }}
    >
        {[...Array(4)].map((_, i) => (
          <div
            key={i}
            style={{
              background: 'var(--nx-surface)',
              border: '1px solid var(--nx-border)',
              borderRadius: 12,
              padding: '1rem 1.125rem',
              boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
              animation: `nx-skeleton-fade-in 0.4s ease both`,
              animationDelay: `${i * 0.08}s`,
            }}
          >
            <SkeletonLine width="50%" height={10} delay={`${i * 0.08}s`} />
            <div style={{ marginTop: 10, marginBottom: 6 }}>
              <SkeletonLine width="70%" height={20} delay={`${i * 0.08 + 0.04}s`} />
            </div>
            <SkeletonLine width="40%" height={10} delay={`${i * 0.08 + 0.08}s`} />
          </div>
        ))}
    </div>
  )
}

// ---------------------------------------------------------------------------
// SkeletonTable
// ---------------------------------------------------------------------------
export function SkeletonTable({ rows = 5 }: { rows?: number }) {
  return (
    <div style={{ padding: '0 1.125rem' }}>
        {[...Array(rows)].map((_, i) => (
          <div
            key={i}
            style={{
              display: 'flex',
              gap: 16,
              padding: '12px 0',
              borderBottom: '1px solid var(--nx-border)',
              alignItems: 'center',
              animation: `nx-skeleton-fade-in 0.35s ease both`,
              animationDelay: `${i * 0.06}s`,
            }}
          >
            <SkeletonLine width={60} height={10} delay={`${i * 0.06}s`} />
            <SkeletonLine width="40%" height={10} delay={`${i * 0.06 + 0.03}s`} />
            <SkeletonLine width="20%" height={10} delay={`${i * 0.06 + 0.06}s`} />
            <SkeletonLine width={50} height={10} delay={`${i * 0.06 + 0.09}s`} />
          </div>
        ))}
    </div>
  )
}

// ---------------------------------------------------------------------------
// PageSkeleton — full-page cohesive layout
// ---------------------------------------------------------------------------
export function PageSkeleton() {
  return (
    <div>

      {/* Page header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '1.25rem',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <SkeletonLine width={180} height={22} delay="0s" />
          <SkeletonLine width={260} height={11} delay="0.06s" />
        </div>
        <SkeletonLine width={120} height={34} delay="0.1s" />
      </div>

      {/* Metrics row */}
      <SkeletonMetrics />

      {/* Table card */}
      <div
        style={{
          background: 'var(--nx-surface)',
          border: '1px solid var(--nx-border)',
          borderRadius: 12,
          overflow: 'hidden',
          boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
        }}
      >
        {/* Table header bar */}
        <div
          style={{
            padding: '0.875rem 1.125rem',
            borderBottom: '1px solid var(--nx-border)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            background: 'var(--nx-surface2)',
          }}
        >
          <SkeletonLine width={120} height={14} delay="0.05s" />
          <SkeletonLine width={80} height={14} delay="0.1s" />
        </div>

        <SkeletonTable />
      </div>
    </div>
  )
}
