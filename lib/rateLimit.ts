// In-memory rate limiter — 5 attempts per 15 minutes per IP
// Resets on server restart; sufficient for single-instance deployments.

interface Bucket {
  count: number
  resetAt: number
}

const store = new Map<string, Bucket>()

const MAX_ATTEMPTS = 5
const WINDOW_MS = 15 * 60 * 1000 // 15 minutes

export function checkRateLimit(ip: string): { allowed: boolean; retryAfterMs: number } {
  const now = Date.now()
  const bucket = store.get(ip)

  if (!bucket || now >= bucket.resetAt) {
    store.set(ip, { count: 1, resetAt: now + WINDOW_MS })
    return { allowed: true, retryAfterMs: 0 }
  }

  if (bucket.count >= MAX_ATTEMPTS) {
    return { allowed: false, retryAfterMs: bucket.resetAt - now }
  }

  bucket.count++
  return { allowed: true, retryAfterMs: 0 }
}

export function resetRateLimit(ip: string) {
  store.delete(ip)
}

// Prune expired entries periodically to avoid memory growth
setInterval(() => {
  const now = Date.now()
  for (const [key, bucket] of store) {
    if (now >= bucket.resetAt) store.delete(key)
  }
}, 5 * 60 * 1000)
