'use client'
import { useEffect, useState } from 'react'
import Loading from '@/components/Loading'

interface StaffUser {
  id: string
  name: string
  email: string
  role: string
  active: boolean
  lastLogin?: string
  createdAt: string
}

const ROLE_COLORS: Record<string, { color: string; bg: string; label: string }> = {
  owner:   { color: 'var(--nx-purple)', bg: 'var(--nx-accent-dim)', label: 'Owner' },
  manager: { color: 'var(--nx-blue)',  bg: 'var(--nx-blue-dim)',  label: 'Manager' },
  cashier: { color: 'var(--nx-green)', bg: 'var(--nx-green-dim)', label: 'Cashier' },
}

const ROLE_PERMISSIONS: Record<string, string[]> = {
  owner:   ['Full access to everything — all pages, all data, all settings'],
  manager: ['Dashboard, Sales, Purchasing, Finance, Inventory', 'Cannot manage staff accounts or system settings'],
  cashier: ['Log Entry only — can record sales and expenses', 'Cannot view financial reports or customer data'],
}

export default function UsersPage() {
  const [users, setUsers] = useState<StaffUser[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [form, setForm] = useState({ name: '', email: '', pin: '', confirmPin: '', role: 'cashier' })

  const load = () => {
    fetch('/api/users')
      .then(r => r.json()).catch(() => ({ users: [] }))
      .then(d => { setUsers(d.users || []); setLoading(false) })
  }

  useEffect(() => { load() }, [])

  const save = async () => {
    setError('')
    if (!form.name || !form.email || !form.pin) { setError('All fields are required'); return }
    if (form.pin.length < 4) { setError('PIN must be at least 4 digits'); return }
    if (form.pin !== form.confirmPin) { setError('PINs do not match'); return }
    setSaving(true)
    const res = await fetch('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: form.name, email: form.email, pin: form.pin, role: form.role })
    })
    if (!res.ok) { setError('Failed to save — try again'); setSaving(false); return }
    const data = await res.json().catch(() => ({}))
    if (data.error) { setError(data.error); setSaving(false); return }
    load()
    setForm({ name: '', email: '', pin: '', confirmPin: '', role: 'cashier' })
    setShowForm(false)
    setSaving(false)
  }

  const deleteUser = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to delete ${name}? This cannot be undone.`)) return
    const res = await fetch(`/api/users/${id}`, { method: 'DELETE' })
    const data = await res.json().catch(() => ({}))
    if (data.error) { alert(data.error); return }
    load()
  }

  const toggleActive = async (id: string, active: boolean) => {
    await fetch(`/api/users/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ active: !active })
    })
    load()
  }

  if (loading) return <Loading />

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Staff & Users</div>
          <div className="page-sub">Manage who has access and what they can do</div>
        </div>
        <button className="btn btn-primary" onClick={() => setShowForm(!showForm)}>
          {showForm ? 'Cancel' : '+ Add Staff'}
        </button>
      </div>

      <div className="metric-grid">
        {[
          { label: 'Total Staff', value: users.length.toString(), color: 'purple', sub: 'All accounts' },
          { label: 'Active', value: users.filter(u => u.active).length.toString(), color: 'green', sub: 'Can log in' },
          { label: 'Managers', value: users.filter(u => u.role === 'manager').length.toString(), color: 'blue', sub: 'Limited access' },
          { label: 'Cashiers', value: users.filter(u => u.role === 'cashier').length.toString(), color: 'green', sub: 'Entry only' },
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
          <div className="card-header"><h3>Add Staff Member</h3></div>
          <div className="card-body">
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Full Name *</label>
                <input type="text" placeholder="e.g. John Mwangi" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
              </div>
              <div className="form-group">
                <label className="form-label">Email *</label>
                <input type="email" placeholder="john@example.com" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Role *</label>
              <select value={form.role} onChange={e => setForm(f => ({ ...f, role: e.target.value }))}>
                <option value="cashier">Cashier — Log entries only</option>
                <option value="manager">Manager — Sales, purchasing, inventory</option>
                <option value="owner">Owner — Full access</option>
              </select>
              <div style={{ marginTop: 8, padding: '8px 10px', background: 'var(--nx-surface2)', borderRadius: 'var(--radius-md)', fontSize: 11, color: 'var(--nx-text2)' }}>
                {ROLE_PERMISSIONS[form.role]?.map((p, i) => <div key={i}>• {p}</div>)}
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">PIN (4+ digits) *</label>
                <input type="password" placeholder="••••" value={form.pin} onChange={e => setForm(f => ({ ...f, pin: e.target.value.replace(/\D/g, '') }))} maxLength={8} />
              </div>
              <div className="form-group">
                <label className="form-label">Confirm PIN *</label>
                <input type="password" placeholder="••••" value={form.confirmPin} onChange={e => setForm(f => ({ ...f, confirmPin: e.target.value.replace(/\D/g, '') }))} maxLength={8} />
              </div>
            </div>
            {error && <div className="alert-bar danger" style={{ marginBottom: 12 }}><span>✕</span> {error}</div>}
            <button className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', padding: 10 }} onClick={save} disabled={saving}>
              {saving ? 'Adding...' : 'Add Staff Member'}
            </button>
          </div>
        </div>
      )}

      <div className="card">
        <div className="card-header"><h3>Staff List</h3></div>
        <table className="data-table">
          <thead>
            <tr><th>Name</th><th>Email</th><th>Role</th><th>Last Login</th><th>Status</th><th>Actions</th></tr>
          </thead>
          <tbody>
            {users.map(u => {
              const rc = ROLE_COLORS[u.role] || ROLE_COLORS.cashier
              return (
                <tr key={u.id}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div style={{ width: 30, height: 30, borderRadius: '50%', background: rc.bg, color: rc.color, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700, flexShrink: 0 }}>
                        {u.name.charAt(0).toUpperCase()}
                      </div>
                      <div style={{ fontWeight: 600, fontSize: 13 }}>{u.name}</div>
                    </div>
                  </td>
                  <td style={{ fontSize: 12, color: 'var(--nx-text2)' }}>{u.email}</td>
                  <td>
                    <span style={{ background: rc.bg, color: rc.color, fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 20, textTransform: 'uppercase' }}>
                      {rc.label}
                    </span>
                  </td>
                  <td style={{ fontSize: 11, color: 'var(--nx-text3)' }}>
                    {u.lastLogin ? new Date(u.lastLogin).toLocaleDateString() : 'Never'}
                  </td>
                  <td>
                    <span style={{ background: u.active ? 'var(--nx-green-dim)' : 'var(--nx-red-dim)', color: u.active ? 'var(--nx-green)' : 'var(--nx-red)', fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 20 }}>
                      {u.active ? 'ACTIVE' : 'INACTIVE'}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button className="btn btn-sm" onClick={() => toggleActive(u.id, u.active)} style={{ fontSize: 11, color: u.active ? 'var(--nx-amber)' : 'var(--nx-green)', borderColor: u.active ? 'var(--nx-amber)' : 'var(--nx-green)' }}>
                        {u.active ? 'Deactivate' : 'Activate'}
                      </button>
                      {u.role !== 'owner' && (
                        <button className="btn btn-sm" onClick={() => deleteUser(u.id, u.name)} style={{ fontSize: 11, color: 'var(--nx-red)', borderColor: 'var(--nx-red)' }}>
                          Delete
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}