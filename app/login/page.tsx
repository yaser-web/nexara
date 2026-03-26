'use client'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'

// Keyframe animations injected via useEffect to avoid <style> JSX tags
const KEYFRAMES = `
@keyframes nx-spin { to { transform: rotate(360deg); } }
@keyframes nx-fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
@keyframes nx-slideIn { from { opacity: 0; transform: translateX(20px); } to { opacity: 1; transform: translateX(0); } }
@keyframes nx-pulse { 0%, 100% { opacity: 0.4; } 50% { opacity: 0.8; } }
`

export default function LoginPage() {
  const [email, setEmail]               = useState('')
  const [pin, setPin]                   = useState('')
  const [error, setError]               = useState('')
  const [loading, setLoading]           = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [remember, setRemember]         = useState(false)
  const router = useRouter()

  // Inject keyframes once into document head
  useEffect(() => {
    const id = 'nx-login-keyframes'
    if (!document.getElementById(id)) {
      const style = document.createElement('style')
      style.id = id
      style.textContent = KEYFRAMES
      document.head.appendChild(style)
    }
  }, [])

  // Check if already authenticated
  useEffect(() => {
    fetch('/api/auth')
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d?.user) router.replace('/dashboard') })
      .catch(() => {})
  }, [router])

  const login = async () => {
    if (!email || !pin) { setError('Please enter your email and password'); return }
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, pin })
      })
      const data = await res.json()
      if (data.error) { setError(data.error); setLoading(false); return }
      router.replace('/dashboard')
    } catch {
      setError('Connection error. Please try again.')
      setLoading(false)
    }
  }

  return (
    <div className="nx-login-root">

      {/* ── LEFT PANEL (desktop only) ─────────────────────────────────────── */}
      <div className="nx-login-left">

        {/* Subtle diagonal wave texture overlay */}
        <div className="nx-login-left-texture" />

        {/* Ambient glow blobs */}
        <div className="nx-login-blob nx-login-blob--1" />
        <div className="nx-login-blob nx-login-blob--2" />

        <div className="nx-login-left-content">

          {/* Logo */}
          <div className="nx-login-logo-wrap">
            <div className="nx-login-logo-icon">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
                <rect x="2" y="2" width="8" height="8" rx="2" fill="white" opacity="0.9"/>
                <rect x="14" y="2" width="8" height="8" rx="2" fill="white" opacity="0.7"/>
                <rect x="2" y="14" width="8" height="8" rx="2" fill="white" opacity="0.7"/>
                <rect x="14" y="14" width="8" height="8" rx="2" fill="white" opacity="0.5"/>
              </svg>
            </div>
            <div className="nx-login-logo-text">
              <div className="nx-login-logo-name">Nexara OS</div>
              <div className="nx-login-logo-tier">Business Assistant</div>
            </div>
          </div>

          {/* Headline */}
          <div className="nx-login-headline">
            Where Operations<br />Meets Intelligence.
          </div>
          <p className="nx-login-left-sub">
            The operating system for business operations, intelligence, and decision-making.
          </p>

          {/* Feature bullets */}
          <div className="nx-login-features">
            {[
              { icon: '⚡', text: 'Real-time sales & expense tracking' },
              { icon: '📦', text: 'Smart inventory management' },
              { icon: '🧾', text: 'Automated invoice generation' },
              { icon: '✦', text: 'AI-powered business insights' },
            ].map(f => (
              <div key={f.text} className="nx-login-feature">
                <span className="nx-login-feature-icon">{f.icon}</span>
                <span>{f.text}</span>
              </div>
            ))}
          </div>

          {/* Live Chat widget */}
          <div className="nx-login-chat">
            <div className="nx-login-chat-avatars">
              {['#6C63FF','#10B981','#F59E0B'].map((c, i) => (
                <div key={i} className="nx-login-chat-avatar" style={{ background: c, marginLeft: i > 0 ? -8 : 0 }} />
              ))}
            </div>
            <div className="nx-login-chat-text">
              <div className="nx-login-chat-label">Support team online</div>
              <div className="nx-login-chat-sub">Avg. response in 2 min</div>
            </div>
            <div className="nx-login-chat-dot" />
          </div>
        </div>
      </div>

      {/* ── RIGHT PANEL ───────────────────────────────────────────────────── */}
      <div className="nx-login-right">
        <div className="nx-login-form-wrap">

          {/* Mobile logo (hidden on desktop) */}
          <div className="nx-login-mobile-logo">
            <div className="nx-login-logo-icon nx-login-logo-icon--mobile">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                <rect x="2" y="2" width="8" height="8" rx="2" fill="white" opacity="0.9"/>
                <rect x="14" y="2" width="8" height="8" rx="2" fill="white" opacity="0.7"/>
                <rect x="2" y="14" width="8" height="8" rx="2" fill="white" opacity="0.7"/>
                <rect x="14" y="14" width="8" height="8" rx="2" fill="white" opacity="0.5"/>
              </svg>
            </div>
            <div className="nx-login-logo-text">
              <div className="nx-login-logo-name nx-login-logo-name--dark">Nexara OS</div>
              <div className="nx-login-logo-tier nx-login-logo-tier--dark">ENTERPRISE TIER</div>
            </div>
          </div>

          <div className="nx-login-form-card">
            <h2 className="nx-login-heading">Welcome back</h2>
            <p className="nx-login-sub">Please enter your credentials to continue</p>

            {/* Email field */}
            <div className="nx-form-group">
              <label className="nx-form-label">EMAIL ADDRESS</label>
              <div className="nx-input-wrap">
                <div className="nx-input-icon">
                  <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="#9CA3AF" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="1" y="3" width="14" height="10" rx="2"/>
                    <polyline points="1,3 8,9 15,3"/>
                  </svg>
                </div>
                <input
                  type="email"
                  placeholder="you@company.com"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && login()}
                  disabled={loading}
                  className="nx-input nx-input--with-icon"
                  autoFocus
                  autoComplete="email"
                />
              </div>
            </div>

            {/* Password field */}
            <div className="nx-form-group">
              <div className="nx-form-label-row">
                <label className="nx-form-label">PASSWORD</label>
                <a href="/forgot-password" className="nx-forgot-link">Forgot Password?</a>
              </div>
              <div className="nx-input-wrap">
                <div className="nx-input-icon">
                  <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="#9CA3AF" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="2" y="7" width="12" height="8" rx="2"/>
                    <path d="M5 7V5a3 3 0 0 1 6 0v2"/>
                    <circle cx="8" cy="11" r="1" fill="#9CA3AF"/>
                  </svg>
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••"
                  value={pin}
                  onChange={e => setPin(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && login()}
                  maxLength={8}
                  disabled={loading}
                  className="nx-input nx-input--with-icon nx-input--with-toggle"
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  className="nx-eye-toggle"
                  onClick={() => setShowPassword(v => !v)}
                  tabIndex={-1}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="#9CA3AF" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M2 8s2.5-4.5 6-4.5S14 8 14 8s-2.5 4.5-6 4.5S2 8 2 8Z"/>
                      <circle cx="8" cy="8" r="1.5"/>
                      <line x1="2" y1="2" x2="14" y2="14"/>
                    </svg>
                  ) : (
                    <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="#9CA3AF" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M2 8s2.5-4.5 6-4.5S14 8 14 8s-2.5 4.5-6 4.5S2 8 2 8Z"/>
                      <circle cx="8" cy="8" r="1.5"/>
                    </svg>
                  )}
                </button>
              </div>
            </div>

            {/* Remember device */}
            <label className="nx-remember">
              <input
                type="checkbox"
                checked={remember}
                onChange={e => setRemember(e.target.checked)}
                className="nx-checkbox"
              />
              <span>Remember this device for 30 days</span>
            </label>

            {/* Error */}
            {error && (
              <div className="nx-login-error">
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="8" cy="8" r="6"/><line x1="8" y1="5" x2="8" y2="9"/><circle cx="8" cy="11.5" r="0.5" fill="currentColor"/></svg>
                {error}
              </div>
            )}

            {/* Sign In button */}
            <button
              onClick={login}
              disabled={loading}
              className="nx-login-btn"
            >
              {loading ? (
                <>
                  <span className="nx-login-spinner" />
                  Signing in...
                </>
              ) : (
                'Sign In to Nexara →'
              )}
            </button>

            {/* ── Mobile only: SSO divider + buttons ──────────────────────── */}
            <div className="nx-sso-section">
              <div className="nx-sso-divider">
                <span>ENTERPRISE SSO</span>
              </div>
              <div className="nx-sso-btns">
                <button className="nx-sso-btn">
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                    <path d="M15.545 6.558a9.4 9.4 0 0 0-.139-1.626H8v3.078h4.236c-.18.97-.74 1.794-1.58 2.347v1.952h2.555c1.496-1.378 2.334-3.41 2.334-5.751Z" fill="#4285F4"/>
                    <path d="M8 16c2.124 0 3.908-.703 5.212-1.9l-2.555-1.953c-.706.472-1.61.752-2.657.752-2.045 0-3.775-1.38-4.394-3.236H.999v2.014A8 8 0 0 0 8 16Z" fill="#34A853"/>
                    <path d="M3.606 9.663A4.83 4.83 0 0 1 3.354 8a4.83 4.83 0 0 1 .252-1.663V4.323H.999A8 8 0 0 0 0 8c0 1.29.309 2.51.999 3.677l2.607-2.014Z" fill="#FBBC05"/>
                    <path d="M8 3.176c1.15 0 2.184.396 2.996 1.174l2.246-2.246C11.905.792 10.12 0 8 0A8 8 0 0 0 .999 4.323L3.606 6.337C4.225 4.48 5.955 3.176 8 3.176Z" fill="#EA4335"/>
                  </svg>
                  Google SSO
                </button>
                <button className="nx-sso-btn">
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="#6B7280" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect x="1" y="4" width="14" height="9" rx="1.5"/><path d="M1 7h14M5 7v6"/></svg>
                  SAML 2.0
                </button>
              </div>
            </div>

            {/* ── Mobile footer ──────────────────────────────────────────── */}
            <div className="nx-login-footer">
              <div className="nx-login-footer-cta">
                Don't have an account?{' '}
                <a href="/contact" className="nx-footer-link-bold">Contact Sales</a>
              </div>
              <div className="nx-login-footer-links">
                <a href="/support" className="nx-footer-link">Support Center</a>
                <a href="/privacy" className="nx-footer-link">Privacy Policy</a>
                <a href="/terms" className="nx-footer-link">Terms of Service</a>
                <a href="/security" className="nx-footer-link">Security Audit</a>
              </div>
              <div className="nx-login-shield">
                <svg width="20" height="20" viewBox="0 0 16 16" fill="none" stroke="#D1D5DB" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M8 1L2 4v4c0 3.5 2.5 6.5 6 7.5C14 14.5 14 11.5 14 8V4L8 1Z"/>
                  <polyline points="5,8 7,10 11,6"/>
                </svg>
                <span>256-bit SSL encrypted</span>
              </div>
            </div>
          </div>
        </div>
      </div>

    </div>
  )
}
