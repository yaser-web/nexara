import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { createSession, deleteSession, logAudit } from '@/lib/auth'
import { checkRateLimit, resetRateLimit } from '@/lib/rateLimit'
import { cookies } from 'next/headers'
import bcrypt from 'bcrypt'

function getClientIp(req: NextRequest): string {
  return (
    req.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
    req.headers.get('x-real-ip') ||
    'unknown'
  )
}

export async function POST(req: NextRequest) {
  try {
    const { email, pin, action } = await req.json()

    if (action === 'logout') {
      const cookieStore = cookies()
      const token = cookieStore.get('nx-session')?.value
      if (token) await deleteSession(token)
      const res = NextResponse.json({ success: true })
      res.cookies.delete('nx-session')
      return res
    }

    if (!email || !pin) {
      return NextResponse.json({ error: 'Email and PIN required' }, { status: 400 })
    }

    // Rate limiting — keyed by IP
    const ip = getClientIp(req)
    const { allowed, retryAfterMs } = checkRateLimit(ip)
    if (!allowed) {
      const seconds = Math.ceil(retryAfterMs / 1000)
      return NextResponse.json(
        { error: `Too many attempts. Try again in ${Math.ceil(seconds / 60)} minute(s).` },
        {
          status: 429,
          headers: { 'Retry-After': String(Math.ceil(retryAfterMs / 1000)) },
        }
      )
    }

    const user = await prisma.staffUser.findUnique({ where: { email } })

    // Unified error prevents email enumeration
    if (!user) {
      return NextResponse.json({ error: 'Invalid email or PIN' }, { status: 401 })
    }

    // Transparent migration: if stored PIN is a plain bcrypt hash prefix it'll start with "$2"
    // If not, it's plain text — compare directly then upgrade to hash
    let pinValid = false
    if (user.pin.startsWith('$2')) {
      pinValid = await bcrypt.compare(pin, user.pin)
    } else {
      // Plain text (legacy) — compare and upgrade on success
      pinValid = user.pin === pin
      if (pinValid) {
        const hash = await bcrypt.hash(pin, 12)
        await prisma.staffUser.update({ where: { id: user.id }, data: { pin: hash } })
      }
    }

    if (!pinValid) {
      return NextResponse.json({ error: 'Invalid email or PIN' }, { status: 401 })
    }

    if (!user.active) {
      return NextResponse.json({ error: 'Account is deactivated. Contact your admin.' }, { status: 403 })
    }

    // Successful login — reset rate limit for this IP
    resetRateLimit(ip)

    const token = await createSession(user.id)

    await prisma.staffUser.update({
      where: { id: user.id },
      data: { lastLogin: new Date() }
    })

    await logAudit({
      userId: user.id,
      userName: user.name,
      action: 'LOGIN',
      entity: 'StaffUser',
      entityId: user.id,
    })

    const res = NextResponse.json({
      user: { id: user.id, name: user.name, email: user.email, role: user.role }
    })

    res.cookies.set('nx-session', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 30 * 24 * 60 * 60,
      path: '/',
    })

    return res
  } catch (error) {
    console.error('[POST /api/auth]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function GET() {
  try {
    const cookieStore = cookies()
    const token = cookieStore.get('nx-session')?.value
    if (!token) return NextResponse.json({ user: null })

    const session = await prisma.userSession.findUnique({
      where: { token },
      include: { user: { select: { id: true, name: true, email: true, role: true } } }
    })

    if (!session || session.expiresAt < new Date()) {
      return NextResponse.json({ user: null })
    }

    return NextResponse.json({ user: session.user })
  } catch (error) {
    console.error('[GET /api/auth]', error)
    return NextResponse.json({ user: null })
  }
}
