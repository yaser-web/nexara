'use client'
import { useEffect, useState, useRef, useCallback } from 'react'
import { useRouter } from 'next/navigation'

// ── Helper: detect if user is typing in an input ────────────────
function isTyping(): boolean {
  const tag = document.activeElement?.tagName?.toLowerCase()
  return (
    tag === 'input' ||
    tag === 'textarea' ||
    tag === 'select' ||
    document.activeElement?.getAttribute('contenteditable') === 'true'
  )
}

// ── Shortcut data ────────────────────────────────────────────────
interface ShortcutGroup {
  title: string
  items: {
    keys: string[]   // each string is one key badge; use '+' literally as a badge
    description: string
    sequential?: boolean  // true when keys are pressed one after the other (G → X)
  }[]
}

const SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    title: 'Navigation',
    items: [
      { keys: ['G', 'D'], description: 'Dashboard', sequential: true },
      { keys: ['G', 'L'], description: 'Log Entry', sequential: true },
      { keys: ['G', 'C'], description: 'Customers', sequential: true },
      { keys: ['G', 'I'], description: 'Invoices', sequential: true },
      { keys: ['G', 'S'], description: 'Settings', sequential: true },
      { keys: ['G', 'R'], description: 'Reports', sequential: true },
    ],
  },
  {
    title: 'Actions',
    items: [
      { keys: ['Ctrl', 'K'], description: 'Command Palette' },
      { keys: ['Ctrl', 'B'], description: 'Toggle Sidebar' },
      { keys: ['Q'], description: 'Quick Add' },
    ],
  },
  {
    title: 'General',
    items: [
      { keys: ['?'], description: 'Show Shortcuts' },
      { keys: ['Esc'], description: 'Close / Cancel' },
    ],
  },
]

export default function KeyboardShortcuts() {
  const router = useRouter()
  const [open, setOpen] = useState(false)

  // Sequential shortcut state
  const [pendingKey, setPendingKey] = useState<string | null>(null)
  const pendingTimeout = useRef<NodeJS.Timeout | null>(null)

  const clearPending = useCallback(() => {
    if (pendingTimeout.current) clearTimeout(pendingTimeout.current)
    setPendingKey(null)
  }, [])

  // ── Global keydown listener ──────────────────────────────────
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      // Never trigger shortcuts while user is typing
      if (isTyping()) return

      const key = e.key.toLowerCase()

      // ── Toggle shortcuts overlay ─────────────────────────────
      if (e.key === '?' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault()
        setOpen(prev => !prev)
        return
      }

      // ── Escape closes overlay ────────────────────────────────
      if (e.key === 'Escape' && open) {
        e.preventDefault()
        setOpen(false)
        clearPending()
        return
      }

      // Don't process other shortcuts while overlay is open
      if (open) return

      // ── Sequential: G then X ─────────────────────────────────
      if (pendingKey === 'g') {
        clearPending()
        const routes: Record<string, string> = {
          d: '/dashboard',
          l: '/log',
          c: '/customers',
          i: '/invoices',
          s: '/settings',
          r: '/reports',
        }
        if (routes[key]) {
          e.preventDefault()
          router.push(routes[key])
        }
        return
      }

      // ── Start G sequence ─────────────────────────────────────
      if (key === 'g' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault()
        setPendingKey('g')
        // Auto-clear after 1 second if no follow-up key
        pendingTimeout.current = setTimeout(clearPending, 1000)
        return
      }

      // ── Q — Quick Add ────────────────────────────────────────
      if (key === 'q' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault()
        clearPending()
        window.dispatchEvent(new CustomEvent('nexara:quickadd'))
        return
      }
    }

    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [open, pendingKey, router, clearPending])

  // ── Clean up pending timeout on unmount ───────────────────────
  useEffect(() => {
    return () => { if (pendingTimeout.current) clearTimeout(pendingTimeout.current) }
  }, [])

  if (!open) return null

  return (
    <div
      className="nx-ks-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Keyboard shortcuts"
      onClick={e => {
        // Close when clicking the backdrop (not the panel)
        if (e.target === e.currentTarget) setOpen(false)
      }}
    >
      <div className="nx-ks-panel">
        {/* Header */}
        <div className="nx-ks-header">
          <span className="nx-ks-title">Keyboard Shortcuts</span>
          <button
            className="nx-ks-close"
            onClick={() => setOpen(false)}
            aria-label="Close shortcuts"
          >
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <line x1="1" y1="1" x2="11" y2="11"/>
              <line x1="11" y1="1" x2="1" y2="11"/>
            </svg>
          </button>
        </div>

        {/* Shortcut grid */}
        <div className="nx-ks-body">
          {SHORTCUT_GROUPS.map(group => (
            <div key={group.title}>
              <div className="nx-ks-section-title">{group.title}</div>
              {group.items.map(item => (
                <div key={item.description} className="nx-ks-row">
                  {/* Description on the left */}
                  <span className="nx-ks-desc">{item.description}</span>

                  {/* Key badge(s) on the right */}
                  <div className="nx-ks-keys">
                    {item.keys.map((k, ki) => (
                      <span key={ki} style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
                        {ki > 0 && (
                          <span className="nx-ks-then">
                            {item.sequential ? 'then' : '+'}
                          </span>
                        )}
                        <kbd className="nx-ks-key">{k}</kbd>
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
