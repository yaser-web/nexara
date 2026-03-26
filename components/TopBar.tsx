'use client'
import { usePathname } from 'next/navigation'
import Link from 'next/link'
import { useEffect, useState, useRef } from 'react'
import { useAuth } from './AuthProvider'

/* ── Page name map ─────────────────────────────────────────────────────────── */
const PAGE_NAMES: Record<string, string> = {
  '/dashboard':       'Dashboard',
  '/log':             'Log Entry',
  '/cashflow':        'Cash Flow',
  '/debts':           'Debts & Credits',
  '/customers':       'Customers',
  '/invoices':        'Invoices',
  '/quotations':      'Quotations',
  '/suppliers':       'Suppliers',
  '/purchase-orders': 'Purchase Orders',
  '/inventory':       'Inventory',
  '/products':        'Product Catalog',
  '/budgets':         'Budgets',
  '/reports':         'AI Reports',
  '/notifications':   'Notifications',
  '/targets':         'Sales Targets',
  '/users':           'Staff & Users',
  '/telegram':        'Telegram Bot',
  '/settings':        'Business Settings',
  '/profit':          'Profit per Product',
  '/messages':        'Messages',
}

/* ── Polling interval ────────────────────────────────────────────────────── */
const POLL_INTERVAL = 30_000

/* ═══════════════════════════════════════════════════════════════════════════
   TOPBAR COMPONENT
   ═══════════════════════════════════════════════════════════════════════════ */
export default function TopBar() {
  const pathname = usePathname()
  const { user, logout } = useAuth()

  const [unread, setUnread]               = useState(0)
  const [showUserMenu, setShowUserMenu]   = useState(false)
  const [menuPos, setMenuPos]             = useState<{ top: number; right: number }>({ top: 0, right: 0 })

  const pollRef    = useRef<NodeJS.Timeout | null>(null)
  const userBtnRef = useRef<HTMLButtonElement>(null)

  /* ── Fetch unread count once on mount then poll every 30s ─────────────── */
  const fetchUnread = () => {
    fetch('/api/notifications?unread=true')
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d) setUnread(d.unreadCount || 0) })
      .catch(() => {})
  }

  useEffect(() => {
    fetchUnread()
    pollRef.current = setInterval(fetchUnread, POLL_INTERVAL)
    return () => { if (pollRef.current) clearInterval(pollRef.current) }
  }, []) // ← empty deps: runs once on mount only

  /* ── Reset badge instantly when visiting /notifications ──────────────── */
  useEffect(() => {
    if (pathname === '/notifications') setUnread(0)
  }, [pathname])

  /* ── Don't render on login page ───────────────────────────────────────── */
  if (pathname === '/login') return null

  /* ── Breadcrumb segments ─────────────────────────────────────────────── */
  const segments = pathname.split('/').filter(Boolean)

  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '0 1.75rem',
      height: 'var(--topbar-h)',
      background: 'var(--nx-surface)',
      borderBottom: '1px solid var(--nx-border)',
      boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
      flexShrink: 0,
      gap: 16,
      position: 'sticky',
      top: 0,
      zIndex: 100,
    }}>

      {/* ── Left: Breadcrumb ────────────────────────────────────────────── */}
      <div
        className="topbar-breadcrumb nx-topbar-left"
        style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}
      >
        <Link
          href="/dashboard"
          className="nx-breadcrumb-link"
          style={{ color: 'var(--nx-text3)', textDecoration: 'none', fontWeight: 500 }}
        >
          Dashboard
        </Link>

        {segments.map((seg, i) => {
          const href = '/' + segments.slice(0, i + 1).join('/')
          const name = PAGE_NAMES[href] || seg.charAt(0).toUpperCase() + seg.slice(1).replace(/-/g, ' ')
          const isLast = i === segments.length - 1

          return (
            <span key={href} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {/* Chevron separator */}
              <svg
                width="8" height="8"
                viewBox="0 0 8 8"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                style={{ color: 'var(--nx-text3)', flexShrink: 0 }}
              >
                <path d="M2 1.5L5.5 4 2 6.5"/>
              </svg>

              {isLast ? (
                <span style={{ color: 'var(--nx-accent)', fontWeight: 700 }}>
                  {name}
                </span>
              ) : (
                <Link
                  href={href}
                  className="nx-breadcrumb-link"
                  style={{ color: 'var(--nx-text2)', textDecoration: 'none' }}
                >
                  {name}
                </Link>
              )}
            </span>
          )
        })}
      </div>

      {/* ── Center: Pill search button ───────────────────────────────────── */}
      <div className="nx-topbar-center">
        <button
          className="nx-search-pill"
          onClick={() => {
            // Open GlobalSearch command palette — dispatch ⌘K / Ctrl+K
            // GlobalSearch listens for (ctrlKey || metaKey) && key === 'k'
            window.dispatchEvent(new KeyboardEvent('keydown', {
              key: 'k',
              metaKey: navigator.platform.includes('Mac'),
              ctrlKey: !navigator.platform.includes('Mac'),
              bubbles: true,
              cancelable: true,
            }))
          }}
          aria-label="Open search (⌘K)"
        >
          {/* Search icon */}
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="7" cy="7" r="5"/>
            <path d="M11 11l3 3"/>
          </svg>

          <span style={{ flex: 1, textAlign: 'left' }}>Search operations...</span>

          {/* ⌘K badge */}
          <kbd className="nx-kbd" style={{
            fontSize: 10,
            fontFamily: 'var(--nx-mono)',
            fontWeight: 600,
            padding: '2px 6px',
            background: 'var(--nx-surface3)',
            border: '1px solid var(--nx-border2)',
            borderRadius: 5,
            color: 'var(--nx-text3)',
            flexShrink: 0,
          }}>
            ⌘K
          </kbd>
        </button>
      </div>

      {/* ── Right: Actions + User ────────────────────────────────────────── */}
      <div className="nx-topbar-right" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>

        {/* + Quick Add — indigo pill button */}
        <button
          className="nx-quick-add-btn"
          onClick={() => {
            // Dispatch the 'nexara:quickadd' custom event (same as pressing Q)
            window.dispatchEvent(new CustomEvent('nexara:quickadd'))
          }}
          aria-label="Quick Add (Q)"
        >
          <svg width="13" height="13" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <line x1="7" y1="1" x2="7" y2="13"/>
            <line x1="1" y1="7" x2="13" y2="7"/>
          </svg>
          Quick Add
        </button>

        {/* Notification bell */}
        <Link
          href="/notifications"
          className="nx-topbar-notif-btn"
          style={{
            position: 'relative',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 36,
            height: 36,
            borderRadius: 'var(--radius-md)',
            background: 'transparent',
            border: '1px solid transparent',
            color: 'var(--nx-text2)',
            textDecoration: 'none',
            transition: 'all 0.12s',
          }}
          onMouseEnter={e => {
            const el = e.currentTarget as HTMLAnchorElement
            el.style.background = 'var(--nx-surface2)'
            el.style.borderColor = 'var(--nx-border)'
          }}
          onMouseLeave={e => {
            const el = e.currentTarget as HTMLAnchorElement
            el.style.background = 'transparent'
            el.style.borderColor = 'transparent'
          }}
        >
          <svg width="17" height="17" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M8 1.5a4.5 4.5 0 0 1 4.5 4.5v3l1 2H2.5l1-2V6A4.5 4.5 0 0 1 8 1.5Z"/>
            <path d="M6.5 13.5a1.5 1.5 0 0 0 3 0"/>
          </svg>

          {/* Unread badge */}
          {unread > 0 && (
            <span className="nx-unread-badge">
              {unread > 9 ? '9+' : unread}
            </span>
          )}
        </Link>

        {/* Settings via user menu */}

        {/* ── User avatar/* ── User avatar + dropdown ───────────────────────────────────── */}
        {user && (
          <div style={{ position: 'relative' }}>
            <button
              ref={userBtnRef}
              onClick={() => {
                if (!showUserMenu && userBtnRef.current) {
                  const rect = userBtnRef.current.getBoundingClientRect()
                  setMenuPos({ top: rect.bottom + 8, right: window.innerWidth - rect.right })
                }
                setShowUserMenu(prev => !prev)
              }}
              className="nx-topbar-user-btn"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '5px 10px 5px 5px',
                background: 'var(--nx-surface2)',
                border: '1px solid var(--nx-border)',
                borderRadius: 'var(--radius-md)',
                cursor: 'pointer',
                fontFamily: 'var(--nx-font)',
                color: 'var(--nx-text)',
                fontSize: 13,
                fontWeight: 600,
                transition: 'all 0.12s',
              }}
            >
              {/* Avatar circle */}
              <div style={{
                width: 26,
                height: 26,
                borderRadius: '50%',
                background: 'var(--nx-gradient)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 11,
                fontWeight: 800,
                color: 'white',
                flexShrink: 0,
                boxShadow: '0 2px 6px rgba(91,95,199,0.25)',
              }}>
                {user.name.charAt(0).toUpperCase()}
              </div>

              <span suppressHydrationWarning style={{ maxWidth: 90, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {user.name.split(' ')[0]}
              </span>

              {/* Role badge */}
              <span style={{
                fontSize: 9,
                fontWeight: 700,
                padding: '2px 6px',
                borderRadius: 10,
                background: 'var(--nx-accent-dim)',
                color: 'var(--nx-accent)',
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
                border: '1px solid rgba(91,95,199,0.15)',
                flexShrink: 0,
              }}>
                {user.role}
              </span>

              {/* Chevron */}
              <svg
                width="10" height="10"
                viewBox="0 0 10 10"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                style={{
                  color: 'var(--nx-text3)',
                  transform: showUserMenu ? 'rotate(180deg)' : 'rotate(0deg)',
                  transition: 'transform 0.15s',
                  flexShrink: 0,
                }}
              >
                <path d="M2 3.5L5 6.5l3-3"/>
              </svg>
            </button>

            {/* Clean white dropdown */}
            {showUserMenu && (
              <>
                {/* Click-away overlay */}
                <div
                  onClick={() => setShowUserMenu(false)}
                  style={{ position: 'fixed', inset: 0, zIndex: 9998 }}
                />

                <div style={{
                  position: 'fixed',
                  right: menuPos.right,
                  top: menuPos.top,
                  background: 'var(--nx-surface)',
                  border: '1px solid var(--nx-border)',
                  borderRadius: 'var(--radius-lg)',
                  padding: '6px',
                  minWidth: 200,
                  zIndex: 9999,
                  boxShadow: 'var(--nx-shadow-lg)',
                  animation: 'nx-topbar-menu-in 0.18s cubic-bezier(0.16,1,0.3,1) both',
                  transformOrigin: 'top right',
                }}>
                  {/* User header */}
                  <div style={{
                    padding: '8px 10px 10px',
                    borderBottom: '1px solid var(--nx-border)',
                    marginBottom: 4,
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                      <div style={{
                        width: 32,
                        height: 32,
                        borderRadius: '50%',
                        background: 'var(--nx-gradient)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 14,
                        fontWeight: 800,
                        color: 'white',
                        flexShrink: 0,
                        boxShadow: '0 2px 8px rgba(91,95,199,0.25)',
                      }}
                      suppressHydrationWarning
                      >
                        {user.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--nx-text)' }}>
                          {user.name}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--nx-text3)', marginTop: 1 }}>
                          {user.email}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Menu items */}
                  <Link
                    href="/settings"
                    onClick={() => setShowUserMenu(false)}
                    className="nx-topbar-menu-item"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 9,
                      padding: '8px 10px',
                      fontSize: 13,
                      color: 'var(--nx-text2)',
                      textDecoration: 'none',
                      borderRadius: 'var(--radius-sm)',
                      transition: 'all 0.12s',
                    }}
                  >
                    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                      <circle cx="8" cy="8" r="2.5"/>
                      <path d="M8 1.5v1M8 13.5v1M1.5 8h1M13.5 8h1M3.4 3.4l.7.7M11.9 11.9l.7.7M12.6 3.4l-.7.7M4.1 11.9l-.7.7"/>
                    </svg>
                    Business Settings
                  </Link>

                  <Link
                    href="/users"
                    onClick={() => setShowUserMenu(false)}
                    className="nx-topbar-menu-item"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 9,
                      padding: '8px 10px',
                      fontSize: 13,
                      color: 'var(--nx-text2)',
                      textDecoration: 'none',
                      borderRadius: 'var(--radius-sm)',
                      transition: 'all 0.12s',
                    }}
                  >
                    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                      <circle cx="6" cy="5" r="2.5"/>
                      <path d="M1 14c0-2.761 2.239-5 5-5s5 2.239 5 5"/>
                      <circle cx="12" cy="5.5" r="2"/>
                      <path d="M15 14c0-2.209-1.343-4-3-4"/>
                    </svg>
                    Staff & Users
                  </Link>

                  <Link
                    href="/notifications"
                    onClick={() => setShowUserMenu(false)}
                    className="nx-topbar-menu-item"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 9,
                      padding: '8px 10px',
                      fontSize: 13,
                      color: 'var(--nx-text2)',
                      textDecoration: 'none',
                      borderRadius: 'var(--radius-sm)',
                      transition: 'all 0.12s',
                    }}
                  >
                    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M8 1.5a4.5 4.5 0 0 1 4.5 4.5v3l1 2H2.5l1-2V6A4.5 4.5 0 0 1 8 1.5Z"/>
                      <path d="M6.5 13.5a1.5 1.5 0 0 0 3 0"/>
                    </svg>
                    Notifications
                    {unread > 0 && (
                      <span style={{
                        marginLeft: 'auto',
                        background: 'var(--nx-red)',
                        color: 'white',
                        borderRadius: 10,
                        padding: '1px 6px',
                        fontSize: 9,
                        fontWeight: 700,
                      }}>
                        {unread}
                      </span>
                    )}
                  </Link>

                  {/* Divider + sign out */}
                  <div style={{ borderTop: '1px solid var(--nx-border)', marginTop: 4, paddingTop: 4 }}>
                    <button
                      onClick={() => { setShowUserMenu(false); logout() }}
                      className="nx-topbar-menu-item nx-topbar-menu-danger"
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 9,
                        padding: '8px 10px',
                        fontSize: 13,
                        color: 'var(--nx-red)',
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        width: '100%',
                        fontFamily: 'var(--nx-font)',
                        borderRadius: 'var(--radius-sm)',
                        transition: 'all 0.12s',
                      }}
                    >
                      <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                        <path d="M6 2H3a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>
                        <path d="M11 11l3-3-3-3"/>
                        <line x1="14" y1="8" x2="6" y2="8"/>
                      </svg>
                      Sign Out
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}