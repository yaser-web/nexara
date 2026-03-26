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

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const { emoji } = await req.json();
    if (!emoji) return NextResponse.json({ error: 'emoji required' }, { status: 400 });

    const messageId = params.id;

    const existing = await prisma.reaction.findUnique({
      where: { messageId_userId_emoji: { messageId, userId: user.id, emoji } },
    });

    if (existing) {
      await prisma.reaction.delete({ where: { id: existing.id } });
    } else {
      await prisma.reaction.create({
        data: { messageId, userId: user.id, emoji },
      });
    }

    const reactions = await prisma.reaction.findMany({
      where: { messageId },
      include: { user: { select: { id: true, name: true } } },
    });

    return NextResponse.json({ reactions, toggled: existing ? 'removed' : 'added' });
  } catch (error) {
    console.error('[POST /api/messages/[id]/react]', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
