'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react'
import { createPortal } from 'react-dom'

// ── Types ────────────────────────────────────────────────────────────────────

type ToastType = 'success' | 'error' | 'info' | 'undo'

interface ToastAction {
  label: string
  onClick: () => void
}

interface ToastItem {
  id: string
  message: string
  type: ToastType
  action?: ToastAction
  duration: number
  createdAt: number
}

interface ToastContextValue {
  addToast: (item: Omit<ToastItem, 'id' | 'createdAt'>) => void
}

// ── Context ──────────────────────────────────────────────────────────────────

const ToastContext = createContext<ToastContextValue | null>(null)

// ── Imperative API singleton ─────────────────────────────────────────────────

// We hold a stable ref that the module-level `toast` object calls into.
// It gets populated once the provider mounts.
let _addToast: ToastContextValue['addToast'] | null = null

function generateId(): string {
  return Math.random().toString(36).slice(2, 9)
}

// ── Single Toast component ────────────────────────────────────────────────────

const ACCENT: Record<ToastType, string> = {
  success: '#10B981',
  error:   '#F43F5E',
  info:    '#3B82F6',
  undo:    '#F59E0B',
}

interface ToastItemProps {
  item: ToastItem
  onDismiss: (id: string) => void
}

function ToastItemComponent({ item, onDismiss }: ToastItemProps) {
  const { id, message, type, action, duration } = item
  const accent = ACCENT[type]

  // Progress bar: counts down from 100 → 0
  const [progress, setProgress] = useState(100)
  const [paused, setPaused] = useState(false)
  const [exiting, setExiting] = useState(false)

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const elapsedRef = useRef(0)
  const startTimeRef = useRef(Date.now())
  const remainingRef = useRef(duration)

  const dismiss = useCallback(() => {
    if (exiting) return
    setExiting(true)
    if (timerRef.current) clearTimeout(timerRef.current)
    if (intervalRef.current) clearInterval(intervalRef.current)
    // Let the exit animation play (300ms) then remove
    setTimeout(() => onDismiss(id), 320)
  }, [exiting, id, onDismiss])

  // Auto-dismiss timer
  const startTimer = useCallback(() => {
    startTimeRef.current = Date.now()
    timerRef.current = setTimeout(dismiss, remainingRef.current)

    const tick = 50 // ms
    intervalRef.current = setInterval(() => {
      elapsedRef.current += tick
      const pct = Math.max(0, 100 - (elapsedRef.current / duration) * 100)
      setProgress(pct)
    }, tick)
  }, [dismiss, duration])

  const stopTimer = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current)
    if (intervalRef.current) clearInterval(intervalRef.current)
    const elapsed = Date.now() - startTimeRef.current
    remainingRef.current = Math.max(0, remainingRef.current - elapsed)
  }, [])

  useEffect(() => {
    startTimer()
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Swipe-to-dismiss
  const touchStartX = useRef(0)
  const touchStartY = useRef(0)

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX
    touchStartY.current = e.touches[0].clientY
    stopTimer()
    setPaused(true)
  }

  const handleTouchEnd = (e: React.TouchEvent) => {
    const dx = e.changedTouches[0].clientX - touchStartX.current
    const dy = e.changedTouches[0].clientY - touchStartY.current
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) {
      dismiss()
    } else {
      setPaused(false)
      startTimer()
    }
  }

  const handleMouseEnter = () => {
    stopTimer()
    setPaused(true)
  }

  const handleMouseLeave = () => {
    setPaused(false)
    startTimer()
  }

  return (
    <div
      className={`nx-toast nx-toast--${type}${exiting ? ' nx-toast--exit' : ''}`}
      onClick={dismiss}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      role="alert"
      aria-live="assertive"
    >
      {/* Left accent bar */}
      <div className="nx-toast__accent" style={{ backgroundColor: accent }} />

      {/* Body */}
      <div className="nx-toast__body">
        {/* Icon */}
        <span className="nx-toast__icon" style={{ color: accent }}>
          {type === 'success' && (
            <svg width="15" height="15" viewBox="0 0 15 15" fill="none">
              <circle cx="7.5" cy="7.5" r="6.5" stroke={accent} strokeWidth="1.2" opacity="0.5" />
              <path d="M4.5 7.5l2.5 2.5 3.5-4" stroke={accent} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
          {type === 'error' && (
            <svg width="15" height="15" viewBox="0 0 15 15" fill="none">
              <circle cx="7.5" cy="7.5" r="6.5" stroke={accent} strokeWidth="1.2" opacity="0.5" />
              <path d="M5 5l5 5M10 5l-5 5" stroke={accent} strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          )}
          {type === 'info' && (
            <svg width="15" height="15" viewBox="0 0 15 15" fill="none">
              <circle cx="7.5" cy="7.5" r="6.5" stroke={accent} strokeWidth="1.2" opacity="0.5" />
              <path d="M7.5 7v4" stroke={accent} strokeWidth="1.6" strokeLinecap="round" />
              <circle cx="7.5" cy="4.5" r="0.9" fill={accent} />
            </svg>
          )}
          {type === 'undo' && (
            <svg width="15" height="15" viewBox="0 0 15 15" fill="none">
              <path d="M4 5H9.5a3.5 3.5 0 010 7H5" stroke={accent} strokeWidth="1.5" strokeLinecap="round" />
              <path d="M4 5l2-2M4 5l2 2" stroke={accent} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
        </span>

        <span className="nx-toast__message">{message}</span>

        {/* Action button (e.g. Undo) */}
        {action && (
          <button
            className="nx-toast__action"
            style={{ color: accent, borderColor: `${accent}40`, backgroundColor: `${accent}14` }}
            onClick={e => {
              e.stopPropagation()
              action.onClick()
              dismiss()
            }}
          >
            {action.label}
          </button>
        )}

        {/* Close button */}
        <button
          className="nx-toast__close"
          onClick={e => { e.stopPropagation(); dismiss() }}
          aria-label="Dismiss notification"
        >
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
            <path d="M1.5 1.5l7 7M8.5 1.5l-7 7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </button>
      </div>

      {/* Progress bar */}
      <div className="nx-toast__progress-track">
        <div
          className="nx-toast__progress-bar"
          style={{
            width: `${progress}%`,
            backgroundColor: accent,
            transition: paused ? 'none' : 'width 50ms linear',
          }}
        />
      </div>
    </div>
  )
}

// ── ToastProvider ────────────────────────────────────────────────────────────

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const [mounted, setMounted] = useState(false)

  useEffect(() => { setMounted(true) }, [])

  const addToast = useCallback((item: Omit<ToastItem, 'id' | 'createdAt'>) => {
    const newToast: ToastItem = {
      ...item,
      id: generateId(),
      createdAt: Date.now(),
    }

    setToasts(prev => {
      // Keep max 3 — drop oldest if we're at cap
      const next = [...prev, newToast]
      return next.length > 3 ? next.slice(next.length - 3) : next
    })
  }, [])

  const removeToast = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id))
  }, [])

  // Register the imperative API
  useEffect(() => {
    _addToast = addToast
    return () => { _addToast = null }
  }, [addToast])

  return (
    <ToastContext.Provider value={{ addToast }}>
      {children}
      {mounted && createPortal(
        <div className="nx-toast-container" aria-label="Notifications">
          {toasts.map(item => (
            <ToastItemComponent
              key={item.id}
              item={item}
              onDismiss={removeToast}
            />
          ))}
        </div>,
        document.body
      )}
    </ToastContext.Provider>
  )
}

// ── useToast hook ────────────────────────────────────────────────────────────

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>')
  return ctx
}

// ── Imperative toast object ──────────────────────────────────────────────────

export const toast = {
  success(message: string) {
    _addToast?.({ message, type: 'success', duration: 4000 })
  },
  error(message: string) {
    _addToast?.({ message, type: 'error', duration: 4000 })
  },
  info(message: string) {
    _addToast?.({ message, type: 'info', duration: 4000 })
  },
  undo(message: string, undoFn: () => void) {
    _addToast?.({
      message,
      type: 'undo',
      duration: 8000,
      action: { label: 'Undo', onClick: undoFn },
    })
  },
}
