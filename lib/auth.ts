import { prisma } from './prisma'
import { cookies } from 'next/headers'

export async function getSession() {
  try {
    const cookieStore = cookies()
    const token = cookieStore.get('nx-session')?.value
    if (!token) return null

    const session = await prisma.userSession.findUnique({
      where: { token },
      include: { user: { select: { id: true, name: true, email: true, role: true, active: true } } }
    })

    if (!session) return null
    if (session.expiresAt < new Date()) {
      await prisma.userSession.delete({ where: { token } }).catch(() => {})
      return null
    }
    if (!session.user.active) return null

    return session.user
  } catch {
    return null
  }
}

export async function createSession(userId: string): Promise<string> {
  const token = crypto.randomUUID() + crypto.randomUUID()
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // 30 days

  await prisma.userSession.create({
    data: { userId, token, expiresAt }
  })

  // Clean up expired sessions in the background (don't await — fire and forget)
  // Runs 1 in every 20 logins to avoid running on every request
  if (Math.random() < 0.05) {
    prisma.userSession.deleteMany({
      where: { expiresAt: { lt: new Date() } }
    }).catch(() => {})
  }

  return token
}

export async function deleteSession(token: string) {
  await prisma.userSession.delete({ where: { token } }).catch(() => {})
}

export async function cleanupExpiredSessions() {
  // Call this manually from an admin route or cron job if needed
  const deleted = await prisma.userSession.deleteMany({
    where: { expiresAt: { lt: new Date() } }
  })
  return deleted.count
}

export async function logAudit(params: {
  userId?: string
  userName?: string
  action: string
  entity: string
  entityId?: string
  details?: Record<string, unknown>
}) {
  await prisma.auditLog.create({
    data: {
      userId: params.userId,
      userName: params.userName || 'System',
      action: params.action,
      entity: params.entity,
      entityId: params.entityId,
      details: params.details as object,
    }
  }).catch(() => {})
}