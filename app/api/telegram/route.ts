import { NextRequest, NextResponse } from 'next/server'
import { telegramChat } from '@/lib/anthropic'
import { getBusinessSnapshot } from '@/lib/data'
import { prisma } from '@/lib/prisma'

async function sendTelegramMessage(chatId: string, text: string, botToken: string) {
  await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      parse_mode: 'Markdown',
    })
  })
}

export async function POST(req: NextRequest) {
  const body = await req.json()
  const message = body?.message
  if (!message) return NextResponse.json({ ok: true })

  const chatId = String(message.chat.id)
  const userText = message.text || ''

  const config = await prisma.telegramConfig.findFirst({ where: { chatId, active: true } })
  const botToken = config?.botToken || process.env.TELEGRAM_BOT_TOKEN

  if (!botToken) {
    return NextResponse.json({ ok: false, error: 'Bot not configured' })
  }

  if (userText === '/start') {
    await sendTelegramMessage(chatId,
      `👋 Welcome to *BizAI*!\n\nI'm your personal business assistant. I have access to all your real business data.\n\nYou can ask me:\n• 💰 "What's my profit this month?"\n• 📊 "Generate a cash flow report"\n• 📦 "What items are low in stock?"\n• 💳 "How much do I owe?"\n• ➕ "Add a sale of 150,000 for electronics"\n• 🔍 "Analyze my expenses"\n\nWhat would you like to know?`,
      botToken
    )
    return NextResponse.json({ ok: true })
  }

  try {
    const data = await getBusinessSnapshot()
    const reply = await telegramChat(userText, data as Record<string, unknown>)

    const logMatch = reply.match(/\[LOG_TRANSACTION: ({.*?})\]/s)
    let cleanReply = reply.replace(/\[LOG_TRANSACTION:.*?\]/s, '').trim()

    if (logMatch) {
      try {
        const txData = JSON.parse(logMatch[1])
        await prisma.transaction.create({
          data: {
            ...txData,
            date: new Date(txData.date || new Date()),
            isPaid: false,
          }
        })
        cleanReply += '\n\n✅ _Transaction logged successfully!_'
      } catch {}
    }

    await sendTelegramMessage(chatId, cleanReply, botToken)
  } catch {
    await sendTelegramMessage(chatId, '⚠️ Sorry, I encountered an error. Please try again.', botToken)
  }

  return NextResponse.json({ ok: true })
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const token = searchParams.get('token')
    const chatId = searchParams.get('chatId')
    const webhookUrl = searchParams.get('webhookUrl')

    if (!token || !webhookUrl) {
      return NextResponse.json({ error: 'token and webhookUrl required' }, { status: 400 })
    }

    const res = await fetch(`https://api.telegram.org/bot${token}/setWebhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: webhookUrl })
    })
    const telegramRes = await res.json()

    if (telegramRes.ok && chatId) {
      await prisma.telegramConfig.upsert({
        where: { chatId },
        create: { chatId, botToken: token, active: true },
        update: { botToken: token, active: true }
      })
    }

    return NextResponse.json({ telegram: telegramRes })
  } catch (error) {
    console.error('[GET /api/telegram]', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}