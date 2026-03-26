'use client'
import { useEffect, useState } from 'react'

interface Props {
  /** CSS selector for the scrollable container. Defaults to 'main'. */
  scrollSelector?: string
}

const SCROLL_THRESHOLD = 400

export default function ScrollToTop({ scrollSelector = 'main' }: Props) {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    // Locate the scrollable container
    const container = document.querySelector(scrollSelector) ?? window

    const handleScroll = () => {
      const scrollTop =
        container instanceof Window
          ? window.scrollY
          : (container as Element).scrollTop

      setVisible(scrollTop > SCROLL_THRESHOLD)
    }

    container.addEventListener('scroll', handleScroll, { passive: true })
    // Check on mount in case the page is already scrolled (e.g. after navigation)
    handleScroll()

    return () => container.removeEventListener('scroll', handleScroll)
  }, [scrollSelector])

  const scrollToTop = () => {
    const container = document.querySelector(scrollSelector)

    if (container) {
      container.scrollTo({ top: 0, behavior: 'smooth' })
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  return (
    <button
      className={`nx-scroll-top${visible ? ' nx-scroll-top--visible' : ''}`}
      onClick={scrollToTop}
      aria-label="Scroll to top"
      title="Scroll to top"
    >
      {/* Up-arrow SVG */}
      <svg
        width="14"
        height="14"
        viewBox="0 0 14 14"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M7 11V3"/>
        <path d="M3 6l4-4 4 4"/>
      </svg>
    </button>
  )
}
