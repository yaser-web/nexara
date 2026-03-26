'use client'
import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

export default function RootPage() {
  const router = useRouter()
  useEffect(() => {
    if (window.innerWidth <= 768) {
      router.replace('/mobile')
    } else {
      router.replace('/dashboard')
    }
  }, [router])
  return null
}