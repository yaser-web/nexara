import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getSession } from '@/lib/auth'

export async function DELETE(_: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await getSession()
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    if (session.role !== 'owner' && session.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    // Prevent deleting the last owner
    const user = await prisma.staffUser.findUnique({ where: { id: params.id } })
    if (user?.role === 'owner') {
      const ownerCount = await prisma.staffUser.count({ where: { role: 'owner' } })
      if (ownerCount <= 1) {
        return NextResponse.json({ error: 'Cannot delete the last owner account' }, { status: 400 })
      }
    }
    await prisma.staffUser.delete({ where: { id: params.id } })
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('[DELETE /api/users/[id]]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await getSession()
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    if (session.role !== 'owner' && session.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const { active } = await req.json()
    const user = await prisma.staffUser.update({
      where: { id: params.id },
      data: { active }
    })
    return NextResponse.json({ user })
  } catch (error) {
    console.error('[PATCH /api/users/[id]]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
