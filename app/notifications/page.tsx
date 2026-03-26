'use client'
import { useEffect, useState } from 'react'
import Loading from '@/components/Loading'

interface Notification {
  id: string
  type: string
  title: string
  message: string
  read: boolean
  sentToTelegram: boolean
  createdAt: string
}

const TYPE_CONFIG: Record<string, { icon: string; color: string; bg: string }> = {
  low_stock:      { icon: '📦', color: 'var(--nx-amber)',  bg: 'var(--nx-amber-dim)' },
  overdue_debt:   { icon: '💸', color: 'var(--nx-red)',    bg: 'var(--nx-red-dim)' },
  overdue_invoice:{ icon: '🧾', color: 'var(--nx-red)',    bg: 'var(--nx-red-dim)' },
  budget_alert:   { icon: '⚠️', color: 'var(--nx-amber)',  bg: 'var(--nx-amber-dim)' },
  weekly_report:  { icon: '📊', color: 'var(--nx-accent)', bg: 'var(--nx-accent-dim)' },
  default:        { icon: '🔔', color: 'var(--nx-blue)',   bg: 'var(--nx-blue-dim)' },
}

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [checking, setChecking] = useState(false)
  const [sendingReport, setSendingReport] = useState(false)
  const [filter, setFilter] = useState('all')

  const load = async () => {
    const data = await fetch('/api/notifications').then(r => r.json()).catch(() => ({ notifications: [], unreadCount: 0 }))
    setNotifications(data.notifications || [])
    setUnreadCount(data.unreadCount || 0)
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const checkNow = async () => {
    setChecking(true)
    const data = await fetch('/api/notifications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'check' })
    }).then(r => r.json())
    await load()
    setChecking(false)
    alert(`Check complete — ${data.created} new notification${data.created !== 1 ? 's' : ''} created`)
  }

  const sendWeeklyReport = async () => {
    setSendingReport(true)
    await fetch('/api/notifications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'weekly_report' })
    })
    await load()
    setSendingReport(false)
    alert('Weekly report sent to Telegram!')
  }

  const markAllRead = async () => {
    await fetch('/api/notifications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'mark_all_read' })
    })
    load()
  }

  const markRead = async (id: string) => {
    await fetch('/api/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id })
    })
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n))
    setUnreadCount(prev => Math.max(0, prev - 1))
  }

  const filtered = filter === 'all' ? notifications
    : filter === 'unread' ? notifications.filter(n => !n.read)
    : notifications.filter(n => n.type === filter)

  if (loading) return <Loading />

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Notifications</div>
          <div className="page-sub">Alerts, reminders and automated reports</div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {unreadCount > 0 && (
            <button className="btn" onClick={markAllRead}>Mark all read ({unreadCount})</button>
          )}
          <button className="btn" onClick={checkNow} disabled={checking}>
            {checking ? 'Checking...' : '🔍 Check Now'}
          </button>
          <button className="btn btn-ai" onClick={sendWeeklyReport} disabled={sendingReport}>
            {sendingReport ? 'Sending...' : '📊 Send Weekly Report'}
          </button>
        </div>
      </div>

      <div className="metric-grid">
        {[
          { label: 'Unread', value: unreadCount.toString(), color: unreadCount > 0 ? 'red' : 'green', sub: 'Need attention' },
          { label: 'Total', value: notifications.length.toString(), color: 'blue', sub: 'All notifications' },
          { label: 'Sent to Telegram', value: notifications.filter(n => n.sentToTelegram).length.toString(), color: 'purple', sub: 'Via bot' },
          { label: 'This Week', value: notifications.filter(n => new Date(n.createdAt) > new Date(Date.now() - 7 * 86400000)).length.toString(), color: 'amber', sub: 'Recent alerts' },
        ].map(m => (
          <div key={m.label} className={`metric-card ${m.color}`}>
            <div className="metric-label">{m.label}</div>
            <div className={`metric-value ${m.color}`}>{m.value}</div>
            <div className="metric-sub">{m.sub}</div>
          </div>
        ))}
      </div>

      <div className="tab-bar">
        {[
          ['all', 'All'],
          ['unread', `Unread (${unreadCount})`],
          ['low_stock', 'Low Stock'],
          ['overdue_debt', 'Overdue Debts'],
          ['overdue_invoice', 'Invoices'],
          ['budget_alert', 'Budgets'],
          ['weekly_report', 'Reports'],
        ].map(([k, v]) => (
          <div key={k} className={`tab ${filter === k ? 'active' : ''}`} onClick={() => setFilter(k)}>{v}</div>
        ))}
      </div>

      <div className="card">
        {filtered.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '4rem', color: 'var(--nx-text3)' }}>
            <div style={{ fontSize: 32, marginBottom: 12 }}>🔔</div>
            <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 8 }}>No notifications</div>
            <div style={{ fontSize: 12, marginBottom: 16 }}>Click Check Now to scan for alerts</div>
            <button className="btn btn-primary" onClick={checkNow} disabled={checking}>
              {checking ? 'Checking...' : 'Check Now'}
            </button>
          </div>
        ) : (
          <div>
            {filtered.map((n, idx) => {
              const tc = TYPE_CONFIG[n.type] || TYPE_CONFIG.default
              return (
                <div key={n.id} onClick={() => !n.read && markRead(n.id)} style={{
                  display: 'flex', gap: 14, padding: '14px 16px',
                  borderBottom: idx < filtered.length - 1 ? '1px solid var(--nx-border)' : 'none',
                  background: n.read ? 'transparent' : 'color-mix(in srgb, var(--nx-accent) 4%, transparent)',
                  cursor: n.read ? 'default' : 'pointer',
                  transition: 'background 0.15s',
                }}>
                  <div style={{ width: 36, height: 36, borderRadius: 10, background: tc.bg, color: tc.color, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, flexShrink: 0 }}>
                    {tc.icon}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                      <span style={{ fontSize: 13, fontWeight: 700, color: n.read ? 'var(--nx-text2)' : 'var(--nx-text)' }}>{n.title}</span>
                      {!n.read && <span style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--nx-accent)', flexShrink: 0 }} />}
                      {n.sentToTelegram && <span style={{ fontSize: 9, fontWeight: 700, padding: '1px 6px', borderRadius: 20, background: 'var(--nx-blue-dim)', color: 'var(--nx-blue)' }}>TELEGRAM</span>}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--nx-text2)', marginBottom: 4, lineHeight: 1.5 }}>{n.message}</div>
                    <div style={{ fontSize: 10, color: 'var(--nx-text3)' }}>{new Date(n.createdAt).toLocaleString()}</div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}