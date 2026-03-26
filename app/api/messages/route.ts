import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { encryptMessage, decryptMessage, buildConversationId } from '@/lib/encryption';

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

export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const { searchParams } = new URL(req.url);
    const withUserId = searchParams.get('with');
    const isGroup    = searchParams.get('group') === 'true';
    const before     = searchParams.get('before');
    const limit      = 40;

    let where: Record<string, unknown>;

    if (isGroup) {
      where = { isGroup: true };
    } else if (withUserId) {
      where = {
        isGroup: false,
        OR: [
          { fromUserId: user.id, toUserId: withUserId },
          { fromUserId: withUserId, toUserId: user.id },
        ],
      };
    } else {
      return NextResponse.json({ error: 'Specify ?with=userId or ?group=true' }, { status: 400 });
    }

    if (before) {
      (where as Record<string, unknown>).createdAt = { lt: new Date(before) };
    }

    const messages = await prisma.message.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: {
        fromUser: { select: { id: true, name: true, role: true } },
        reactions: { include: { user: { select: { id: true, name: true } } } },
      },
    });

    const unreadIds = messages
      .filter(m => m.toUserId === user.id && !m.read)
      .map(m => m.id);
    if (unreadIds.length > 0) {
      await prisma.message.updateMany({
        where: { id: { in: unreadIds } },
        data: { read: true, readAt: new Date() },
      });
    }

    const conversationId = isGroup
      ? buildConversationId(user.id)
      : buildConversationId(user.id, withUserId!);

    const decrypted = await Promise.all(
      messages.map(async (msg) => {
        let text = '';
        try {
          text = await decryptMessage(msg.content, msg.iv, conversationId);
        } catch {
          text = '[encrypted message]';
        }
        return {
          id:        msg.id,
          text,
          fileUrl:   msg.fileUrl,
          fileName:  msg.fileName,
          fileType:  msg.fileType,
          isGroup:   msg.isGroup,
          read:      msg.read,
          readAt:    msg.readAt,
          createdAt: msg.createdAt,
          fromUser:  msg.fromUser,
          toUserId:  msg.toUserId,
          reactions: msg.reactions,
          isMine:    msg.fromUserId === user.id,
        };
      })
    );

    return NextResponse.json({ messages: decrypted.reverse(), currentUserId: user.id });
  } catch (error) {
    console.error('[GET /api/messages]', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const body = await req.json();
    const { text, toUserId, isGroup, fileUrl, fileName, fileType } = body;

    if (!text && !fileUrl) {
      return NextResponse.json({ error: 'Message or file required' }, { status: 400 });
    }
    if (!isGroup && !toUserId) {
      return NextResponse.json({ error: 'toUserId required for DMs' }, { status: 400 });
    }

    const conversationId = isGroup
      ? buildConversationId(user.id)
      : buildConversationId(user.id, toUserId);

    const plaintext = text || '';
    const { ciphertext, iv } = await encryptMessage(plaintext, conversationId);

    const message = await prisma.message.create({
      data: {
        fromUserId: user.id,
        toUserId:   isGroup ? null : toUserId,
        content:    ciphertext,
        iv,
        fileUrl:    fileUrl || null,
        fileName:   fileName || null,
        fileType:   fileType || null,
        isGroup:    Boolean(isGroup),
      },
      include: {
        fromUser:  { select: { id: true, name: true, role: true } },
        reactions: true,
      },
    });

    return NextResponse.json({
      id:        message.id,
      text:      plaintext,
      fileUrl:   message.fileUrl,
      fileName:  message.fileName,
      fileType:  message.fileType,
      isGroup:   message.isGroup,
      read:      message.read,
      createdAt: message.createdAt,
      fromUser:  message.fromUser,
      reactions: [],
      isMine:    true,
    });
  } catch (error) {
    console.error('[POST /api/messages]', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
