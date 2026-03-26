export const dynamic = 'force-dynamic'

import type { Metadata } from 'next'
import './globals.css'
import { ThemeProvider } from '@/components/ThemeProvider'
import { AuthProvider } from '@/components/AuthProvider'
import { ToastProvider } from '@/components/Toast'
import MobileLayoutWrapper from '@/components/MobileLayoutWrapper'
import QuickAdd from '@/components/QuickAdd'
import GlobalSearch from '@/components/GlobalSearch'

export const metadata: Metadata = {
  title: 'Nexara OS',
  description: 'Business Intelligence Platform',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="light">
      <body>
        <ThemeProvider>
          <AuthProvider>
            <ToastProvider>
              <MobileLayoutWrapper>
                {children}
              </MobileLayoutWrapper>
              {/* QuickAdd: fixed FAB + panel overlay, safe outside shell */}
              <QuickAdd />
              {/* GlobalSearch: renders the ⌘K command palette modal at body level */}
              <GlobalSearch />
            </ToastProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}