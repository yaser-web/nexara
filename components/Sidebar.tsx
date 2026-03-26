'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useTheme } from './ThemeProvider'
import { useAuth } from './AuthProvider'
import { useEffect, useState, useRef } from 'react'

/* ── SVG icon library ──────────────────────────────────────────────────────── */
const Icons: Record<string, JSX.Element> = {
  // Dashboard — 2×2 grid of squares
  dashboard: (<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect x="1.5" y="1.5" width="5.5" height="5.5" rx="1.5"/><rect x="9" y="1.5" width="5.5" height="5.5" rx="1.5"/><rect x="1.5" y="9" width="5.5" height="5.5" rx="1.5"/><rect x="9" y="9" width="5.5" height="5.5" rx="1.5"/></svg>),
  // Log Entry — pencil writing on a line
  log: (<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M11 2.5a1.5 1.5 0 0 1 2.5 1.5L5 12.5l-3 .5.5-3L11 2.5Z"/><line x1="2.5" y1="14.5" x2="13.5" y2="14.5"/></svg>),
  // Notifications — bell with clapper
  notifications: (<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M8 1.5a4.5 4.5 0 0 1 4.5 4.5v3l1 2H2.5l1-2V6A4.5 4.5 0 0 1 8 1.5Z"/><path d="M6.5 13.5a1.5 1.5 0 0 0 3 0"/></svg>),
  // Customers — single person silhouette
  customers: (<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="8" cy="5" r="3"/><path d="M2.5 14c0-3.038 2.462-5.5 5.5-5.5s5.5 2.462 5.5 5.5"/></svg>),
  // Invoices — document with fold and lines
  invoices: (<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M9.5 1.5H3.5a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1v-8L9.5 1.5Z"/><path d="M9.5 1.5V5.5h4"/><line x1="5" y1="8.5" x2="11" y2="8.5"/><line x1="5" y1="11" x2="8.5" y2="11"/></svg>),
  // Quotations — speech bubble with lines (price quote)
  quotations: (<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M14 1.5H2a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h3v2.5L8.5 11.5H14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1Z"/><line x1="4" y1="5.5" x2="12" y2="5.5"/><line x1="4" y1="8" x2="8.5" y2="8"/></svg>),
  // Sales Targets — bullseye / target
  targets: (<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="8" cy="8" r="6.5"/><circle cx="8" cy="8" r="3.5"/><circle cx="8" cy="8" r="1" fill="currentColor" stroke="none"/></svg>),
  // Suppliers — delivery truck
  suppliers: (<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect x="1" y="4" width="9" height="7" rx="1"/><path d="M10 6.5h3l2 2.5v3h-5V6.5Z"/><circle cx="3.5" cy="12.5" r="1.5"/><circle cx="11.5" cy="12.5" r="1.5"/></svg>),
  // Purchase Orders — clipboard with checkmark
  purchaseOrders: (<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M6 1.5h4a1 1 0 0 1 0 2H6a1 1 0 0 1 0-2Z"/><path d="M3.5 2.5H2.5a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1v-11a1 1 0 0 0-1-1H12.5"/><path d="M5.5 9l2 2 3.5-4"/></svg>),
  // Cash Flow — two arrows forming a cycle (money in/out)
  cashflow: (<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M2 5.5h9.5a3 3 0 0 1 0 6H2"/><path d="M5 3l-3 2.5L5 8"/><path d="M11.5 8.5l3 3-3 3"/></svg>),
  // Debts & Credits — two-way money transfer arrows
  debts: (<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M1.5 5.5h13"/><path d="M11 2.5l3 3-3 3"/><path d="M14.5 10.5H1.5"/><path d="M5 7.5l-3 3 3 3"/></svg>),
  // Budgets — bar chart (spending vs limit)
  budgets: (<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><line x1="1.5" y1="13.5" x2="14.5" y2="13.5"/><rect x="2.5" y="8.5" width="3" height="5" rx="0.5"/><rect x="7" y="5" width="3" height="8.5" rx="0.5"/><rect x="11.5" y="2.5" width="3" height="11" rx="0.5"/></svg>),
  // AI Reports — sparkle / magic star (AI generated)
  reports: (<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M8 1.5L9.5 5.5L13.5 7L9.5 8.5L8 12.5L6.5 8.5L2.5 7L6.5 5.5L8 1.5Z"/><line x1="13" y1="12" x2="14.5" y2="13.5"/><circle cx="13" cy="12" r="1"/></svg>),
  // Product Catalog — price tag
  products: (<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M8.5 1.5H13.5a1 1 0 0 1 1 1V7.5a1 1 0 0 1-.3.7l-6.5 6.5a1 1 0 0 1-1.4 0L1.8 9.7a1 1 0 0 1 0-1.4L8.5 1.5Z"/><circle cx="11.5" cy="4.5" r="1" fill="currentColor" stroke="none"/></svg>),
  // Inventory — stacked boxes/shelves
  inventory: (<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M1.5 5.5L8 2l6.5 3.5v5.5L8 14.5l-6.5-3.5V5.5Z"/><path d="M1.5 5.5L8 9l6.5-3.5"/><line x1="8" y1="9" x2="8" y2="14.5"/></svg>),
  // Staff & Users — two people side by side
  users: (<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="5.5" cy="5" r="2.5"/><path d="M1 13.5c0-2.485 2.015-4.5 4.5-4.5s4.5 2.015 4.5 4.5"/><circle cx="12" cy="5.5" r="2"/><path d="M10.5 13.5c0-1.933 1.12-3.5 2.5-3.5s2.5 1.567 2.5 3.5"/></svg>),
  // Messages — chat bubble
  messages: (<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H2a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h3v2.5L8.5 12H14a1 1 0 0 0 1-1V3a1 1 0 0 0-1-1Z"/><line x1="4" y1="6" x2="12" y2="6"/><line x1="4" y1="9" x2="9" y2="9"/></svg>),
  // Telegram Bot — paper plane (send)
  telegram: (<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2L1.5 6.5l4.5 2 1.5 4.5 2.5-2.5L13 13 14 2Z"/><line x1="6" y1="8.5" x2="10" y2="5"/></svg>),
  // Business Settings — gear / cog
  settings: (<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="8" cy="8" r="2.5"/><path d="M8 1v1.5M8 13.5V15M1 8h1.5M13.5 8H15M3.05 3.05l1.06 1.06M11.9 11.9l1.06 1.06M12.95 3.05l-1.06 1.06M4.11 11.9l-1.06 1.06"/></svg>),
  // Help Center — circle with question mark
  help: (<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="8" cy="8" r="6.5"/><path d="M6 6a2 2 0 1 1 2.5 1.9C8 8.4 8 9 8 9"/><circle cx="8" cy="11.5" r="0.75" fill="currentColor" stroke="none"/></svg>),
  // Sign out — door with arrow
  logout: (<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M6 2H3a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/><path d="M11 11l3-3-3-3"/><line x1="14" y1="8" x2="6" y2="8"/></svg>),
  sun: (<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><circle cx="8" cy="8" r="3"/><line x1="8" y1="1" x2="8" y2="2.5"/><line x1="8" y1="13.5" x2="8" y2="15"/><line x1="1" y1="8" x2="2.5" y2="8"/><line x1="13.5" y1="8" x2="15" y2="8"/><line x1="3.05" y1="3.05" x2="4.1" y2="4.1"/><line x1="11.9" y1="11.9" x2="12.95" y2="12.95"/><line x1="12.95" y1="3.05" x2="11.9" y2="4.1"/><line x1="4.1" y1="11.9" x2="3.05" y2="12.95"/></svg>),
  moon: (<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><path d="M13.5 9A6 6 0 0 1 7 2.5a6 6 0 1 0 6.5 6.5Z"/></svg>),
  chevronRight: (<svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><path d="M4 2l4 4-4 4"/></svg>),
  chevronLeft: (<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><path d="M9 2L4 7l5 5"/></svg>),
}

const nav = [
  { section: 'Overview', items: [
    { href: '/dashboard', label: 'Dashboard', icon: 'dashboard' },
    { href: '/log',       label: 'Log Entry',  icon: 'log' },
    { href: '/notifications', label: 'Notifications', icon: 'notifications', badge: 'notifications' },
  ]},
  { section: 'Sales', items: [
    { href: '/customers',  label: 'Customers',     icon: 'customers' },
    { href: '/invoices',   label: 'Invoices',       icon: 'invoices' },
    { href: '/quotations', label: 'Quotations',     icon: 'quotations' },
    { href: '/targets',    label: 'Sales Targets',  icon: 'targets' },
  ]},
  { section: 'Purchasing', items: [
    { href: '/suppliers',        label: 'Suppliers',        icon: 'suppliers' },
    { href: '/purchase-orders',  label: 'Purchase Orders',  icon: 'purchaseOrders' },
  ]},
  { section: 'Finance', items: [
    { href: '/cashflow', label: 'Cash Flow',      icon: 'cashflow' },
    { href: '/debts',    label: 'Debts & Credits', icon: 'debts' },
    { href: '/budgets',  label: 'Budgets',         icon: 'budgets' },
    { href: '/reports',  label: 'AI Reports',      icon: 'reports' },
  ]},
  { section: 'Operations', items: [
    { href: '/products',  label: 'Product Catalog', icon: 'products' },
    { href: '/inventory', label: 'Inventory',        icon: 'inventory' },
  ]},
  { section: 'Team', items: [
    { href: '/messages', label: 'Messages', icon: 'messages', badge: 'messages' },
  ]},
  { section: 'Settings', items: [
    { href: '/settings', label: 'Business Settings', icon: 'settings' },
    { href: '/users',    label: 'Staff & Users',      icon: 'users' },
    { href: '/telegram', label: 'Telegram Bot',       icon: 'telegram' },
  ]},
]

const POLL_INTERVAL = 30_000

export default function Sidebar() {
  const pathname = usePathname()
  const { theme, toggle } = useTheme()
  const { user, logout } = useAuth()
  const isLight = theme === 'light'

  const [collapsed, setCollapsed]           = useState(false)
  const [unreadCount, setUnreadCount]       = useState(0)
  const [unreadMessages, setUnreadMessages] = useState(0)
  const [hoveredHref, setHoveredHref]       = useState<string | null>(null)
  // ── Hydration guard ──────────────────────────────────────────────────────
  // Prevents SSR/client mismatch on user-dependent content (avatar initials,
  // name, role). Server renders with user=null; client must match until mount.
  const [mounted, setMounted] = useState(false)

  const notifPollRef = useRef<NodeJS.Timeout | null>(null)
  const msgPollRef   = useRef<NodeJS.Timeout | null>(null)

  const fetchNotifCount = () => {
    fetch('/api/notifications?unread=true')
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d) setUnreadCount(d.unreadCount || 0) })
      .catch(() => {})
  }

  const fetchMsgCount = () => {
    fetch('/api/messages/unread')
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d) setUnreadMessages(d.count || 0) })
      .catch(() => {})
  }

  useEffect(() => {
    setMounted(true)
    fetchNotifCount()
    fetchMsgCount()
    notifPollRef.current = setInterval(fetchNotifCount, POLL_INTERVAL)
    msgPollRef.current   = setInterval(fetchMsgCount,   POLL_INTERVAL)
    return () => {
      if (notifPollRef.current) clearInterval(notifPollRef.current)
      if (msgPollRef.current)   clearInterval(msgPollRef.current)
    }
  }, [])

  useEffect(() => {
    if (pathname === '/messages')      setUnreadMessages(0)
    if (pathname === '/notifications') setUnreadCount(0)
  }, [pathname])

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'b') {
        e.preventDefault()
        setCollapsed(c => !c)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  if (pathname === '/login') return null

  const allItems = nav.flatMap(g => g.items)

  const getBadgeCount = (badge?: string) => {
    if (!mounted) return 0
    if (badge === 'notifications') return unreadCount
    if (badge === 'messages')      return unreadMessages
    return 0
  }

  // User initial — safe empty string until mounted to prevent hydration mismatch
  const userInitial = mounted && user ? user.name.charAt(0).toUpperCase() : ''

  /* ── COLLAPSED SIDEBAR ─────────────────────────────────────────────────── */
  // collapsed is always false on server — gate behind mounted to avoid mismatch
  if (mounted && collapsed) {
    return (
      <aside style={{
        width: 60,
        background: 'var(--nx-surface)',
        borderRight: '1px solid var(--nx-border)',
        display: 'flex',
        flexDirection: 'column',
        height: '100vh',
        position: 'sticky',
        top: 0,
        overflow: 'visible',
        flexShrink: 0,
        transition: 'width 0.22s cubic-bezier(0.16,1,0.3,1)',
      }}>
        <div style={{ padding: '14px 0', display: 'flex', flexDirection: 'column', alignItems: 'center', borderBottom: '1px solid var(--nx-border)', gap: 0 }}>
          <button
            onClick={() => setCollapsed(false)}
            title="Expand sidebar (Ctrl+B)"
            style={{ width: 32, height: 32, background: 'var(--nx-gradient)', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, animation: 'nx-logo-glow 3s ease-in-out infinite', border: 'none', cursor: 'pointer', transition: 'opacity 0.12s' }}
            onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.opacity = '0.75' }}
            onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.opacity = '1' }}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <rect x="2" y="2" width="5" height="5" rx="1.5" fill="rgba(255,255,255,0.9)"/>
              <rect x="9" y="2" width="5" height="5" rx="1.5" fill="rgba(255,255,255,0.9)"/>
              <rect x="2" y="9" width="5" height="5" rx="1.5" fill="rgba(255,255,255,0.9)"/>
              <rect x="9" y="9" width="5" height="5" rx="1.5" fill="rgba(255,255,255,0.6)"/>
            </svg>
          </button>
        </div>

        <nav style={{ flex: 1, padding: '8px 0', overflowY: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
          {allItems.map(item => {
            const active = pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href))
            const badgeCount = getBadgeCount((item as any).badge)
            return (
              <div key={item.href} style={{ position: 'relative' }}>
                <Link href={item.href} title={item.label} onMouseEnter={() => setHoveredHref(item.href)} onMouseLeave={() => setHoveredHref(null)} className={`nx-collapsed-item${active ? ' active' : ''}`}>
                  {Icons[item.icon]}
                  {badgeCount > 0 && (
                    <span style={{ position: 'absolute', top: 3, right: 3, width: 7, height: 7, borderRadius: '50%', background: 'var(--nx-red)', border: '1.5px solid var(--nx-surface)', animation: 'nx-badge-pulse 2s ease-in-out infinite' }} />
                  )}
                </Link>
                {hoveredHref === item.href && (
                  <div style={{ position: 'absolute', left: 50, top: '50%', transform: 'translateY(-50%)', background: 'var(--nx-surface)', border: '1px solid var(--nx-border)', borderRadius: 8, padding: '5px 10px', fontSize: 12, fontWeight: 600, color: 'var(--nx-text)', whiteSpace: 'nowrap', zIndex: 1000, pointerEvents: 'none', boxShadow: 'var(--nx-shadow-md)', animation: 'nx-scale-in 0.12s cubic-bezier(0.16,1,0.3,1) both' }}>
                    {item.label}
                    {badgeCount > 0 && <span style={{ marginLeft: 6, background: 'var(--nx-red)', color: 'white', borderRadius: 10, padding: '1px 5px', fontSize: 10, fontWeight: 700 }}>{badgeCount}</span>}
                  </div>
                )}
              </div>
            )
          })}
        </nav>

        <div style={{ padding: '10px 0', borderTop: '1px solid var(--nx-border)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
          {/* suppressHydrationWarning: userInitial is '' on server, real initial after mount */}
          <div suppressHydrationWarning title={mounted && user ? user.name : ''} style={{ width: 30, height: 30, borderRadius: '50%', background: 'var(--nx-gradient)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 800, color: 'white', cursor: 'pointer', boxShadow: '0 2px 8px rgba(91,95,199,0.25)' }}>
            {userInitial}
          </div>
          <button suppressHydrationWarning onClick={toggle} className="nx-collapse-btn" title={isLight ? 'Switch to dark mode' : 'Switch to light mode'}>{isLight ? Icons.moon : Icons.sun}</button>
        </div>
      </aside>
    )
  }

  /* ── FULL SIDEBAR ──────────────────────────────────────────────────────── */
  return (
    <aside style={{ width: 'var(--sidebar-w)', background: 'var(--nx-surface)', borderRight: '1px solid var(--nx-border)', display: 'flex', flexDirection: 'column', height: '100vh', position: 'sticky', top: 0, overflowY: 'auto', flexShrink: 0, transition: 'width 0.22s cubic-bezier(0.16,1,0.3,1)' }}>

      {/* Logo — click to collapse */}
      <div style={{ padding: '16px 14px 14px', borderBottom: '1px solid var(--nx-border)', flexShrink: 0 }}>
        <button
          onClick={() => setCollapsed(true)}
          title="Collapse sidebar (Ctrl+B)"
          style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'none', border: 'none', cursor: 'pointer', padding: 0, width: '100%', fontFamily: 'var(--nx-font)', borderRadius: 'var(--radius-md)', transition: 'opacity 0.12s' }}
          onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.opacity = '0.75' }}
          onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.opacity = '1' }}
        >
          <div style={{ width: 34, height: 34, background: 'var(--nx-gradient)', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, animation: 'nx-logo-glow 3s ease-in-out infinite' }}>
            <svg width="18" height="18" viewBox="0 0 16 16" fill="none">
              <rect x="2" y="2" width="5" height="5" rx="1.5" fill="rgba(255,255,255,0.95)"/>
              <rect x="9" y="2" width="5" height="5" rx="1.5" fill="rgba(255,255,255,0.95)"/>
              <rect x="2" y="9" width="5" height="5" rx="1.5" fill="rgba(255,255,255,0.95)"/>
              <rect x="9" y="9" width="5" height="5" rx="1.5" fill="rgba(255,255,255,0.55)"/>
            </svg>
          </div>
          <div style={{ textAlign: 'left' }}>
            <div style={{ fontSize: 15, fontWeight: 800, letterSpacing: '-0.4px', color: 'var(--nx-text)', lineHeight: 1.2 }}>Nexara OS</div>
            <div style={{ fontSize: 9, color: 'var(--nx-accent)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', marginTop: 1 }}>Enterprise Tier</div>
          </div>
        </button>
      </div>

      {/* Nav */}
      <nav style={{ flex: 1, padding: '8px', overflowY: 'auto' }}>
        {nav.map((group, groupIdx) => (
          <div key={group.section}>
            {groupIdx > 0 && <div className="nx-nav-divider" />}
            {group.items.map(item => {
              const active = pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href))
              const badgeCount = getBadgeCount((item as any).badge)
              return (
                <Link key={item.href} href={item.href} className={`nx-nav-link${active ? ' active' : ''}`} style={{ fontWeight: active ? 600 : 500 }}>
                  <span className="nx-nav-icon" style={{ color: active ? 'var(--nx-accent)' : 'var(--nx-text3)' }}>{Icons[item.icon]}</span>
                  <span style={{ flex: 1 }}>{item.label}</span>
                  {badgeCount > 0 && (
                    <span style={{ fontSize: 9, fontWeight: 700, padding: '2px 6px', borderRadius: 10, background: (item as any).badge === 'messages' ? 'var(--nx-accent-dim)' : 'var(--nx-red-dim)', color: (item as any).badge === 'messages' ? 'var(--nx-accent)' : 'var(--nx-red)', border: (item as any).badge === 'messages' ? '1px solid rgba(91,95,199,0.15)' : '1px solid rgba(239,68,68,0.15)', animation: 'nx-badge-pulse 2s ease-in-out infinite' }}>
                      {badgeCount}
                    </span>
                  )}
                </Link>
              )
            })}
          </div>
        ))}
      </nav>

      {/* Bottom */}
      <div style={{ padding: '10px', borderTop: '1px solid var(--nx-border)', display: 'flex', flexDirection: 'column', gap: 8, flexShrink: 0 }}>
        <Link href="/help" style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '7px 10px', borderRadius: 'var(--radius-sm)', color: 'var(--nx-text3)', textDecoration: 'none', fontSize: 12, fontWeight: 500, transition: 'all 0.12s' }}
          onMouseEnter={e => { (e.currentTarget as HTMLAnchorElement).style.background = 'var(--nx-surface2)'; (e.currentTarget as HTMLAnchorElement).style.color = 'var(--nx-text2)' }}
          onMouseLeave={e => { (e.currentTarget as HTMLAnchorElement).style.background = 'transparent'; (e.currentTarget as HTMLAnchorElement).style.color = 'var(--nx-text3)' }}>
          {Icons.help}
          Help Center
        </Link>

        {/* User card — gated by mounted to prevent hydration mismatch */}
        {mounted && user && (
          <div className="nx-user-card">
            <div suppressHydrationWarning style={{ width: 28, height: 28, borderRadius: '50%', background: 'var(--nx-gradient)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 800, color: 'white', flexShrink: 0, boxShadow: '0 2px 8px rgba(91,95,199,0.25)' }}>
              {userInitial}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div suppressHydrationWarning style={{ fontSize: 12, fontWeight: 700, color: 'var(--nx-text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user.name}</div>
              <div suppressHydrationWarning style={{ fontSize: 9, color: 'var(--nx-text3)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.06em' }}>{user.role}</div>
            </div>
            <button suppressHydrationWarning onClick={toggle} className="nx-collapse-btn" title={isLight ? 'Switch to dark mode' : 'Switch to light mode'} style={{ padding: 4 }}>{isLight ? Icons.moon : Icons.sun}</button>
            <button onClick={logout} title="Sign out" className="nx-collapse-btn" style={{ padding: 4, color: 'var(--nx-text3)' }}
              onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.color = 'var(--nx-red)' }}
              onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.color = 'var(--nx-text3)' }}>
              {Icons.logout}
            </button>
          </div>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '7px 10px', background: 'var(--nx-green-dim)', border: '1px solid rgba(16,185,129,0.15)', borderRadius: 'var(--radius-md)', fontSize: 11, color: 'var(--nx-green)', fontWeight: 600 }}>
          <span className="nx-ai-status-dot" />
          AI Connected · Claude
        </div>
      </div>
    </aside>
  )
}