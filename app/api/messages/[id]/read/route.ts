import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';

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

export async function PATCH(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    await prisma.message.updateMany({
      where: { id: params.id, toUserId: user.id },
      data: { read: true, readAt: new Date() },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('[PATCH /api/messages/[id]/read]', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
