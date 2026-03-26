import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function GET() {
  try {
    let settings = await prisma.businessSettings.findFirst()
    if (!settings) {
      settings = await prisma.businessSettings.create({ data: { name: 'My Business' } })
    }
    return NextResponse.json({ settings })
  } catch (error) {
    console.error('[GET /api/settings]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json()
    let settings = await prisma.businessSettings.findFirst()
    if (!settings) {
      settings = await prisma.businessSettings.create({ data: { name: 'My Business' } })
    }
    const updated = await prisma.businessSettings.update({
      where: { id: settings.id },
      data: {
        name: body.name,
        tagline: body.tagline,
        address: body.address,
        city: body.city,
        country: body.country,
        phone: body.phone,
        email: body.email,
        website: body.website,
        tinNumber: body.tinNumber,
        vrn: body.vrn,
        bankName: body.bankName,
        bankAccount: body.bankAccount,
        bankBranch: body.bankBranch,
        invoiceNotes: body.invoiceNotes,
        invoiceFooter: body.invoiceFooter,
      }
    })
    return NextResponse.json({ settings: updated })
  } catch (error) {
    console.error('[PATCH /api/settings]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
