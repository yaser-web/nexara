'use client'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import TopBar from './TopBar'
import Sidebar from './Sidebar'
import PageTransition from './PageTransition'

export default function MobileLayoutWrapper({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const [isMobile, setIsMobile] = useState(false)

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 769)
    check()
    window.addEventListener('resize', check)
    return () => window.removeEventListener('resize', check)
  }, [])

  // No chrome on login or mobile dashboard
  if (pathname === '/login' || pathname === '/mobile') {
    return <>{children}</>
  }

  // On mobile screens, show content without desktop sidebar/topbar
  // so navigation from the mobile page (e.g. /invoices) doesn't break layout
  if (isMobile) {
    return (
      <div style={{ minHeight: '100dvh', background: 'var(--nx-bg)', fontFamily: 'var(--nx-font)' }}>
        {children}
      </div>
    )
  }

  // Desktop: full shell
  return (
    <div className="app-shell">
      <div className="desktop-sidebar">
        <Sidebar />
      </div>
      <div className="shell-main">
        <TopBar />
        <PageTransition>
          <main className="shell-content">
            {children}
          </main>
        </PageTransition>
      </div>
    </div>
  )
}