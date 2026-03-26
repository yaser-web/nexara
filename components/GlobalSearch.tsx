'use client'
import { useState, useEffect, useRef, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { useRouter, usePathname } from 'next/navigation'

/* ─── Types ─────────────────────────────────────────────────── */
interface SearchResult {
  type: string; label: string; sub: string; href: string; meta?: string; icon: string; color: string
}
interface CommandItem {
  id: string; label: string; sub: string; icon: string; color: string; href: string; shortcut?: string
}
interface NavItem {
  id: string; label: string; sub: string; icon: string; href: string; section: string
}
interface RecentItem {
  id: string; label: string; sub: string; icon: string; color: string; href: string; timestamp: number
}

/* ─── Commands ────────────────────────────────────────────────── */
const COMMANDS: CommandItem[] = [
  { id: 'new-sale',      label: 'New Sale',         sub: 'Record a sale',              icon: '+', color: '#10B981', href: '/log?type=sale',              shortcut: '' },
  { id: 'new-expense',   label: 'Log Expense',      sub: 'Record an expense',          icon: '−', color: '#F43F5E', href: '/log?type=expense',           shortcut: '' },
  { id: 'new-invoice',   label: 'Create Invoice',   sub: 'Generate invoice',           icon: '▤', color: '#3B82F6', href: '/invoices?action=new',        shortcut: '' },
  { id: 'new-quotation', label: 'Create Quotation', sub: 'Draft a quote',              icon: '◇', color: '#F59E0B', href: '/quotations?action=new',      shortcut: '' },
  { id: 'new-order',     label: 'Purchase Order',   sub: 'Create PO',                  icon: '↓', color: '#8B5CF6', href: '/purchase-orders?action=new', shortcut: '' },
  { id: 'ai-report',     label: 'AI Report',        sub: 'Generate business insights', icon: '✦', color: '#6C63FF', href: '/reports',                    shortcut: '' },
]

const NAV_COMMANDS: NavItem[] = [
  { id: 'nav-dashboard',  label: 'Dashboard',       sub: 'Overview',               icon: '⬡',  href: '/dashboard',  section: 'Navigate' },
  { id: 'nav-customers',  label: 'Customers',       sub: 'Customer accounts',      icon: '◎',  href: '/customers',  section: 'Navigate' },
  { id: 'nav-invoices',   label: 'Invoices',        sub: 'Billing',                icon: '▤',  href: '/invoices',   section: 'Navigate' },
  { id: 'nav-inventory',  label: 'Inventory',       sub: 'Stock levels',           icon: '▦',  href: '/inventory',  section: 'Navigate' },
  { id: 'nav-cashflow',   label: 'Cash Flow',       sub: 'Money movement',         icon: '↻',  href: '/cashflow',   section: 'Navigate' },
  { id: 'nav-products',   label: 'Products',        sub: 'Product catalog',        icon: '⬡',  href: '/products',   section: 'Navigate' },
  { id: 'nav-debts',      label: 'Debts & Credits', sub: 'Outstanding balances',   icon: '⚖',  href: '/debts',      section: 'Navigate' },
  { id: 'nav-reports',    label: 'AI Reports',      sub: 'Business intelligence',  icon: '✦',  href: '/reports',    section: 'Navigate' },
  { id: 'nav-settings',   label: 'Settings',        sub: 'Business configuration', icon: '⚙',  href: '/settings',   section: 'Navigate' },
  { id: 'nav-messages',   label: 'Messages',        sub: 'Team chat',              icon: '💬', href: '/messages',   section: 'Navigate' },
]

const RECENT_KEY = 'nexara-recent-commands'
const MAX_RECENT = 5

function fuzzyMatch(text: string, query: string) {
  return text.toLowerCase().includes(query.toLowerCase())
}
function loadRecent(): RecentItem[] {
  if (typeof window === 'undefined') return []
  try { return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]') } catch { return [] }
}
function saveRecent(item: RecentItem) {
  const prev = loadRecent().filter(r => r.id !== item.id)
  localStorage.setItem(RECENT_KEY, JSON.stringify([{ ...item, timestamp: Date.now() }, ...prev].slice(0, MAX_RECENT)))
}

/* ─── Sub-components ─────────────────────────────────────────── */
function SectionHeader({ title, count }: { title: string; count: number }) {
  return (
    <div className="nx-cmdpal-section-header">
      <span className="nx-cmdpal-section-bar" />
      {title}
      <span className="nx-cmdpal-section-badge">{count}</span>
    </div>
  )
}

interface RowProps {
  icon: string; color: string; label: string; sub: string
  meta?: string; shortcut?: string; isSelected: boolean
  onClick: () => void; onMouseEnter: () => void
}
function ResultRow({ icon, color, label, sub, meta, shortcut, isSelected, onClick, onMouseEnter }: RowProps) {
  return (
    <div className="nx-result-row" data-selected={isSelected} onClick={onClick} onMouseEnter={onMouseEnter}>
      <div className="nx-result-icon" style={{
        background: isSelected ? `${color}28` : 'rgba(255,255,255,0.04)',
        border: `1px solid ${isSelected ? color + '30' : 'rgba(255,255,255,0.07)'}`,
        color,
        boxShadow: isSelected ? `inset 0 1px 0 rgba(255,255,255,0.08), 0 0 12px ${color}18` : 'inset 0 1px 0 rgba(255,255,255,0.06)',
      }}>
        {icon}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="nx-result-label">{label}</div>
        <div className="nx-result-sub">{sub}</div>
      </div>
      {meta && <div className="nx-result-meta" style={{ color }}>{meta}</div>}
      {isSelected && shortcut && <span className="nx-result-shortcut">{shortcut}</span>}
      <span className="nx-result-arrow">→</span>
    </div>
  )
}

/* ─── Main component ─────────────────────────────────────────── */
export default function GlobalSearch() {
  const [open, setOpen]           = useState(false)
  const [query, setQuery]         = useState('')
  const [results, setResults]     = useState<SearchResult[]>([])
  const [loading, setLoading]     = useState(false)
  const [selected, setSelected]   = useState(0)
  const [recentItems, setRecentItems] = useState<RecentItem[]>([])
  const [mounted, setMounted]     = useState(false)

  const inputRef    = useRef<HTMLInputElement>(null)
  const resultsRef  = useRef<HTMLDivElement>(null)
  const router      = useRouter()
  const pathname    = usePathname()
  const debounceRef = useRef<ReturnType<typeof setTimeout>>()

  useEffect(() => { setMounted(true) }, [])
  useEffect(() => { setRecentItems(loadRecent()) }, [])
  useEffect(() => { setOpen(false); setQuery(''); setResults([]) }, [pathname])

  /* ── Global keyboard: Ctrl/Cmd+K ───────────────────────────── */
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault()
        setOpen(prev => !prev)
      }
      if (e.key === 'Escape') { setOpen(false); setQuery(''); setResults([]) }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  useEffect(() => {
    if (open) { setRecentItems(loadRecent()); setTimeout(() => inputRef.current?.focus(), 50) }
  }, [open])

  const search = useCallback((q: string) => {
    clearTimeout(debounceRef.current)
    if (q.length < 2) { setResults([]); setLoading(false); return }
    setLoading(true)
    debounceRef.current = setTimeout(async () => {
      try {
        const data = await fetch(`/api/search?q=${encodeURIComponent(q)}`).then(r => r.json())
        setResults(data.results || [])
        setSelected(0)
      } catch { /* silently fail */ }
      setLoading(false)
    }, 250)
  }, [])

  useEffect(() => { search(query) }, [query, search])

  const q = query.trim()
  const matchedCommands = q ? COMMANDS.filter(c => fuzzyMatch(c.label, q) || fuzzyMatch(c.sub, q)) : COMMANDS
  const matchedNav      = q ? NAV_COMMANDS.filter(n => fuzzyMatch(n.label, q) || fuzzyMatch(n.sub, q)) : NAV_COMMANDS
  const grouped = results.reduce((acc, r) => { if (!acc[r.type]) acc[r.type] = []; acc[r.type].push(r); return acc }, {} as Record<string, SearchResult[]>)

  type FlatItem =
    | { kind: 'recent';  item: RecentItem }
    | { kind: 'command'; item: CommandItem }
    | { kind: 'nav';     item: NavItem }
    | { kind: 'api';     item: SearchResult }

  const flatItems: FlatItem[] = []
  if (!q) recentItems.forEach(item => flatItems.push({ kind: 'recent', item }))
  matchedCommands.forEach(item => flatItems.push({ kind: 'command', item }))
  matchedNav.forEach(item      => flatItems.push({ kind: 'nav',     item }))
  Object.values(grouped).flat().forEach(item => flatItems.push({ kind: 'api', item }))

  useEffect(() => {
    if (!resultsRef.current) return
    const el = resultsRef.current.querySelector('[data-selected="true"]') as HTMLElement | null
    el?.scrollIntoView({ block: 'nearest' })
  }, [selected])

  const navigate = (href: string, recent: RecentItem) => {
    saveRecent(recent)
    setRecentItems(loadRecent())
    router.push(href)
    setOpen(false)
    setQuery('')
    setResults([])
  }

  const resolveItem = (flat: FlatItem): { href: string; recent: RecentItem } => {
    if (flat.kind === 'recent')  return { href: flat.item.href, recent: flat.item }
    if (flat.kind === 'command') return { href: flat.item.href, recent: { id: flat.item.id, label: flat.item.label, sub: flat.item.sub, icon: flat.item.icon, color: flat.item.color, href: flat.item.href, timestamp: Date.now() } }
    if (flat.kind === 'nav')     return { href: flat.item.href, recent: { id: flat.item.id, label: flat.item.label, sub: flat.item.sub, icon: flat.item.icon, color: 'rgba(108,99,255,0.7)', href: flat.item.href, timestamp: Date.now() } }
    return { href: flat.item.href, recent: { id: `api-${flat.item.href}`, label: flat.item.label, sub: flat.item.sub, icon: flat.item.icon, color: flat.item.color, href: flat.item.href, timestamp: Date.now() } }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setSelected(s => (s + 1) % Math.max(flatItems.length, 1)) }
    if (e.key === 'ArrowUp')   { e.preventDefault(); setSelected(s => (s - 1 + Math.max(flatItems.length, 1)) % Math.max(flatItems.length, 1)) }
    if ((e.key === 'Enter' || e.key === 'Tab') && flatItems[selected]) {
      e.preventDefault()
      const { href, recent } = resolveItem(flatItems[selected])
      navigate(href, recent)
    }
  }

  useEffect(() => { setSelected(0) }, [q, results.length])

  const isSelected = (kind: string, id: string) => {
    const idx = flatItems.findIndex(f => {
      if (f.kind !== kind) return false
      if (f.kind === 'recent' || f.kind === 'command' || f.kind === 'nav') return f.item.id === id
      return f.item.href === id
    })
    return idx === selected
  }

  const totalResultCount = matchedCommands.length + matchedNav.length + results.length

  /* ── Don't render portal until mounted (SSR safe) ─────────── */
  if (!mounted) return null

  /* ── Closed: invisible, just listens for ⌘K ───────────────── */
  if (!open) return null

  /* ── Open: render via portal directly into document.body ──── */
  return createPortal(
    <>
      {/* Backdrop — only covers content area, sidebar stays accessible */}
      <div
        style={{
          position: 'fixed',
          top: 0,
          left: 'var(--sidebar-w)',
          right: 0,
          bottom: 0,
          background: 'rgba(0,0,0,0.22)',
          backdropFilter: 'blur(2px)',
          WebkitBackdropFilter: 'blur(2px)',
          zIndex: 9998,
        }}
        onClick={() => { setOpen(false); setQuery(''); setResults([]) }}
      />

      {/* Modal — centered via viewport units, unaffected by any parent */}
      <div className="nx-cmdpal-modal">
        {/* Input row */}
        <div className="nx-cmdpal-input-row">
          <span className="nx-cmdpal-search-icon" style={{ color: q ? 'rgba(108,99,255,0.9)' : 'var(--nx-text3)' }}>⌕</span>
          <input
            ref={inputRef}
            type="text"
            className="nx-cmdpal-input"
            placeholder="Type a command or search..."
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
          />
          {loading && <div className="nx-cmdpal-spinner" />}
          {!loading && query && (
            <button className="nx-cmdpal-clear-btn" onClick={() => { setQuery(''); setResults([]) }}>×</button>
          )}
          <kbd className="nx-cmdpal-esc-kbd">ESC</kbd>
        </div>

        {/* Hint */}
        {!q && <div className="nx-cmdpal-hint">Search customers, invoices, products — or type an action</div>}

        {/* Results */}
        <div className="nx-cmdpal-results" ref={resultsRef}>
          {!q && recentItems.length > 0 && (
            <div>
              <SectionHeader title="Recent" count={recentItems.length} />
              {recentItems.map(item => {
                const flat: FlatItem = { kind: 'recent', item }
                return <ResultRow key={item.id} icon={item.icon} color={item.color} label={item.label} sub={item.sub} isSelected={isSelected('recent', item.id)} onClick={() => { const { href, recent } = resolveItem(flat); navigate(href, recent) }} onMouseEnter={() => setSelected(flatItems.indexOf(flat))} />
              })}
            </div>
          )}
          {matchedCommands.length > 0 && (
            <div>
              <SectionHeader title="Actions" count={matchedCommands.length} />
              {matchedCommands.map(cmd => {
                const flat: FlatItem = { kind: 'command', item: cmd }
                return <ResultRow key={cmd.id} icon={cmd.icon} color={cmd.color} label={cmd.label} sub={cmd.sub} shortcut={cmd.shortcut} isSelected={isSelected('command', cmd.id)} onClick={() => { const { href, recent } = resolveItem(flat); navigate(href, recent) }} onMouseEnter={() => setSelected(flatItems.indexOf(flat))} />
              })}
            </div>
          )}
          {matchedNav.length > 0 && (
            <div>
              <SectionHeader title="Navigate" count={matchedNav.length} />
              {matchedNav.map(nav => {
                const flat: FlatItem = { kind: 'nav', item: nav }
                return <ResultRow key={nav.id} icon={nav.icon} color="rgba(108,99,255,0.7)" label={nav.label} sub={nav.sub} isSelected={isSelected('nav', nav.id)} onClick={() => { const { href, recent } = resolveItem(flat); navigate(href, recent) }} onMouseEnter={() => setSelected(flatItems.indexOf(flat))} />
              })}
            </div>
          )}
          {Object.entries(grouped).map(([type, items]) => (
            <div key={type}>
              <SectionHeader title={type} count={items.length} />
              {items.map(result => {
                const flat: FlatItem = { kind: 'api', item: result }
                return <ResultRow key={`${result.type}-${result.href}`} icon={result.icon} color={result.color} label={result.label} sub={result.sub} meta={result.meta} isSelected={isSelected('api', result.href)} onClick={() => { const { href, recent } = resolveItem(flat); navigate(href, recent) }} onMouseEnter={() => setSelected(flatItems.indexOf(flat))} />
              })}
            </div>
          ))}
          {q.length >= 2 && !loading && totalResultCount === 0 && (
            <div className="nx-cmdpal-empty">
              <div className="nx-cmdpal-empty-icon">⌕</div>
              <div className="nx-cmdpal-empty-title">No results for &ldquo;{q}&rdquo;</div>
              <div className="nx-cmdpal-empty-sub">Try different keywords, or check spelling</div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="nx-cmdpal-footer">
          {[{ keys: '↑↓', label: 'navigate' }, { keys: '↵', label: 'select' }, { keys: 'esc', label: 'close' }].map(({ keys, label }) => (
            <span key={keys} className="nx-cmdpal-footer-hint">
              <kbd className="nx-cmdpal-footer-kbd">{keys}</kbd>{label}
            </span>
          ))}
          {totalResultCount > 0 && <span className="nx-cmdpal-result-count">{totalResultCount} result{totalResultCount !== 1 ? 's' : ''}</span>}
        </div>
      </div>
    </>,
    document.body
  )
}