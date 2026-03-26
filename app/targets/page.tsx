'use client'
import { useEffect, useState } from 'react'
import Loading from '@/components/Loading'

const fmt = (n: number) => 'TZS ' + Math.round(n).toLocaleString()
const fmtShort = (n: number) => {
  if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M'
  if (n >= 1000) return (n / 1000).toFixed(0) + 'K'
  return Math.round(n).toString()
}

interface Target {
  id: string
  name: string
  targetAmount: number
  period: string
  startDate: string
  endDate: string
  achieved: number
  percentage: number
  remaining: number
  daysRemaining: number
  daysElapsed: number
  daysTotal: number
  isOnTrack: boolean
  projectedTotal: number
}

export default function TargetsPage() {
  const [targets, setTargets] = useState<Target[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    name: '', targetAmount: '', period: 'monthly',
    startDate: new Date().toISOString().split('T')[0],
    endDate: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).toISOString().split('T')[0],
  })

  const load = () => {
    fetch('/api/targets').then(r => r.json()).catch(() => ({ targets: [] })).then(d => {
      setTargets(d.targets || [])
      setLoading(false)
    })
  }

  useEffect(() => { load() }, [])

  const save = async () => {
    if (!form.name || !form.targetAmount) return
    setSaving(true)
    await fetch('/api/targets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form)
    })
    load()
    setShowForm(false)
    setForm({ name: '', targetAmount: '', period: 'monthly', startDate: new Date().toISOString().split('T')[0], endDate: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).toISOString().split('T')[0] })
    setSaving(false)
  }

  const deleteTarget = async (id: string) => {
    await fetch(`/api/targets?id=${id}`, { method: 'DELETE' })
    load()
  }

  const getBarColor = (t: Target) => {
    if (t.percentage >= 100) return 'var(--nx-green)'
    if (!t.isOnTrack) return 'var(--nx-red)'
    if (t.percentage >= 75) return 'var(--nx-accent)'
    return 'var(--nx-blue)'
  }

  const totalTarget = targets.reduce((s, t) => s + t.targetAmount, 0)
  const totalAchieved = targets.reduce((s, t) => s + t.achieved, 0)
  const onTrackCount = targets.filter(t => t.isOnTrack).length

  if (loading) return <Loading />

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Sales Targets</div>
          <div className="page-sub">Set revenue goals and track progress in real time</div>
        </div>
        <button className="btn btn-primary" onClick={() => setShowForm(!showForm)}>
          {showForm ? 'Cancel' : '+ New Target'}
        </button>
      </div>

      <div className="metric-grid">
        {[
          { label: 'Total Targets', value: targets.length.toString(), color: 'purple', sub: `${onTrackCount} on track` },
          { label: 'Total Goal', value: 'TZS ' + fmtShort(totalTarget), color: 'blue', sub: 'All targets combined' },
          { label: 'Total Achieved', value: 'TZS ' + fmtShort(totalAchieved), color: 'green', sub: `${totalTarget > 0 ? Math.round((totalAchieved / totalTarget) * 100) : 0}% of goals` },
          { label: 'Remaining', value: 'TZS ' + fmtShort(Math.max(0, totalTarget - totalAchieved)), color: totalAchieved >= totalTarget ? 'green' : 'amber', sub: 'Still to achieve' },
        ].map(m => (
          <div key={m.label} className={`metric-card ${m.color}`}>
            <div className="metric-label">{m.label}</div>
            <div className={`metric-value ${m.color}`}>{m.value}</div>
            <div className="metric-sub">{m.sub}</div>
          </div>
        ))}
      </div>

      {showForm && (
        <div className="card" style={{ marginBottom: '1.25rem', maxWidth: 560 }}>
          <div className="card-header"><h3>New Sales Target</h3></div>
          <div className="card-body">
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Target Name *</label>
                <input type="text" placeholder="e.g. March Sales Target" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
              </div>
              <div className="form-group">
                <label className="form-label">Period</label>
                <select value={form.period} onChange={e => setForm(f => ({ ...f, period: e.target.value }))}>
                  <option value="monthly">Monthly</option>
                  <option value="quarterly">Quarterly</option>
                  <option value="yearly">Yearly</option>
                  <option value="custom">Custom</option>
                </select>
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Target Amount (TZS) *</label>
              <input type="number" placeholder="0" value={form.targetAmount} onChange={e => setForm(f => ({ ...f, targetAmount: e.target.value }))} />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Start Date *</label>
                <input type="date" value={form.startDate} onChange={e => setForm(f => ({ ...f, startDate: e.target.value }))} />
              </div>
              <div className="form-group">
                <label className="form-label">End Date *</label>
                <input type="date" value={form.endDate} onChange={e => setForm(f => ({ ...f, endDate: e.target.value }))} />
              </div>
            </div>
            <button className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', padding: 10 }} onClick={save} disabled={saving}>
              {saving ? 'Saving...' : 'Create Target'}
            </button>
          </div>
        </div>
      )}

      {targets.length === 0 ? (
        <div className="card">
          <div style={{ textAlign: 'center', padding: '4rem', color: 'var(--nx-text3)' }}>
            <div style={{ fontSize: 32, marginBottom: 12 }}>🎯</div>
            <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 8 }}>No targets yet</div>
            <div style={{ fontSize: 12, marginBottom: 16 }}>Set a sales target to start tracking your progress</div>
            <button className="btn btn-primary" onClick={() => setShowForm(true)}>+ Create First Target</button>
          </div>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: '1rem' }}>
          {targets.map(target => {
            const barColor = getBarColor(target)
            const statusLabel = target.percentage >= 100
              ? { label: 'ACHIEVED', color: 'var(--nx-green)', bg: 'var(--nx-green-dim)' }
              : !target.isOnTrack
              ? { label: 'BEHIND', color: 'var(--nx-red)', bg: 'var(--nx-red-dim)' }
              : { label: 'ON TRACK', color: 'var(--nx-green)', bg: 'var(--nx-green-dim)' }
            return (
              <div key={target.id} className="card">
                <div className="card-header">
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 14 }}>{target.name}</div>
                    <div style={{ fontSize: 10, color: 'var(--nx-text3)', marginTop: 2 }}>
                      {target.period} · {target.daysRemaining} days left
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 20, background: statusLabel.bg, color: statusLabel.color }}>{statusLabel.label}</span>
                    <button onClick={() => deleteTarget(target.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--nx-text3)', fontSize: 16 }}>×</button>
                  </div>
                </div>
                <div className="card-body">
                  <div style={{ marginBottom: '1rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                      <span style={{ fontSize: 12, color: 'var(--nx-text2)' }}>Progress</span>
                      <span style={{ fontSize: 13, fontWeight: 800, color: barColor }}>{Math.min(target.percentage, 100)}%</span>
                    </div>
                    <div style={{ height: 8, background: 'var(--nx-surface3)', borderRadius: 4, overflow: 'hidden' }}>
                      <div style={{ height: '100%', width: `${Math.min(100, target.percentage)}%`, background: barColor, borderRadius: 4, transition: 'width 0.5s' }} />
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, marginBottom: '0.875rem' }}>
                    {[
                      { label: 'Achieved', value: fmt(target.achieved), color: 'var(--nx-green)' },
                      { label: 'Remaining', value: fmt(Math.max(0, target.remaining)), color: target.remaining <= 0 ? 'var(--nx-green)' : 'var(--nx-text2)' },
                      { label: 'Target', value: fmt(target.targetAmount), color: 'var(--nx-text)' },
                    ].map(s => (
                      <div key={s.label} style={{ background: 'var(--nx-surface2)', borderRadius: 'var(--radius-md)', padding: '8px 10px', textAlign: 'center' }}>
                        <div style={{ fontSize: 9, color: 'var(--nx-text3)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 4, fontWeight: 700 }}>{s.label}</div>
                        <div style={{ fontSize: 11, fontWeight: 700, fontFamily: 'var(--nx-mono)', color: s.color }}>{s.value}</div>
                      </div>
                    ))}
                  </div>

                  {target.projectedTotal > 0 && (
                    <div style={{ fontSize: 11, color: target.projectedTotal >= target.targetAmount ? 'var(--nx-green)' : 'var(--nx-red)', padding: '6px 10px', background: target.projectedTotal >= target.targetAmount ? 'var(--nx-green-dim)' : 'var(--nx-red-dim)', borderRadius: 'var(--radius-md)' }}>
                      {target.projectedTotal >= target.targetAmount
                        ? `✓ On pace to reach ${fmt(target.projectedTotal)} by end of period`
                        : `⚠ At current rate will only reach ${fmt(target.projectedTotal)}`
                      }
                    </div>
                  )}

                  <div style={{ marginTop: 10 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'var(--nx-text3)', marginBottom: 3 }}>
                      <span>Time elapsed</span>
                      <span>{Math.round((target.daysElapsed / target.daysTotal) * 100) || 0}%</span>
                    </div>
                    <div style={{ height: 3, background: 'var(--nx-surface3)', borderRadius: 2, overflow: 'hidden' }}>
                      <div style={{ height: '100%', width: `${Math.min(100, Math.round((target.daysElapsed / target.daysTotal) * 100))}%`, background: 'var(--nx-text3)', borderRadius: 2 }} />
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}