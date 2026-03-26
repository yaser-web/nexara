import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic'

async function getSessionUser() {
  const cookieStore = cookies();
  const token = cookieStore.get('nx-session')?.value;
  if (!token) return null;

  const session = await prisma.userSession.findUnique({
    where: { token },
    include: { user: true },
  });
  if (!session || session.expiresAt < new Date()) return null;
  return session.user;
}

export async function GET(_req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ count: 0 });

    const count = await prisma.message.count({
      where: { toUserId: user.id, read: false },
    });

    return NextResponse.json({ count });
  } catch (error) {
    console.error('[GET /api/messages/unread]', error);
    return NextResponse.json({ count: 0 });
  }
}
