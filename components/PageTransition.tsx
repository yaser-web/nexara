'use client'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState, useCallback } from 'react'

/* ── PageTransition ─────────────────────────────────────────────────────────
   Content-only fade transition. The app shell (sidebar + topbar) stays
   completely static — only the main content area fades/slides between routes.

   Old behaviour: radial canvas wipe that covered the ENTIRE viewport,
   making navigation feel like a full page reload. This caused the "app
   disappeared and came back" feeling flagged in UX review.

   New behaviour:
   - Same section (e.g. /invoices → /invoices/123): instant swap, no flash
   - Different section: 120ms fade-out → swap → 220ms fade-in
   - prefers-reduced-motion: instant swap, no animation
   ──────────────────────────────────────────────────────────────────────────── */

const isSameSection = (prev: string, next: string): boolean => {
  const p = '/' + prev.split('/')[1]
  const n = '/' + next.split('/')[1]
  return p === n && p !== '/'
}

export default function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname          = usePathname()
  const [display, setDisplay]   = useState(children)
  const [visible, setVisible]   = useState(true)
  const prevPath          = useRef(pathname)
  const transitioning     = useRef(false)

  const [mounted, setMounted] = useState(false)
  useEffect(() => { setMounted(true) }, [])

  const [reduced, setReduced] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReduced(mq.matches)
    const h = (e: MediaQueryListEvent) => setReduced(e.matches)
    mq.addEventListener('change', h)
    return () => mq.removeEventListener('change', h)
  }, [])

  const swap = useCallback((next: React.ReactNode, sameSection: boolean) => {
    if (transitioning.current) { setDisplay(next); return }
    if (reduced || sameSection) { setDisplay(next); return }

    transitioning.current = true
    // Fade out
    setVisible(false)
    setTimeout(() => {
      setDisplay(next)
      // Fade in
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setVisible(true)
          setTimeout(() => { transitioning.current = false }, 220)
        })
      })
    }, 110)
  }, [reduced])

  useEffect(() => {
    if (prevPath.current !== pathname) {
      const prev = prevPath.current
      prevPath.current = pathname
      swap(children, isSameSection(prev, pathname))
    } else {
      setDisplay(children)
    }
  }, [pathname, children, swap])

  // Pre-mount: plain render to match SSR exactly
  if (!mounted) {
    return (
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        {children}
      </div>
    )
  }

  return (
    <div
      className="nx-page-transition-content"
      style={{
        opacity:    visible ? 1 : 0,
        transform:  visible ? 'translateY(0)' : 'translateY(4px)',
        transition: visible
          ? 'opacity 0.22s ease, transform 0.22s ease'
          : 'opacity 0.11s ease, transform 0.11s ease',
        flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden',
      }}
    >
      {display}
    </div>
  )
}