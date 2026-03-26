import Anthropic from '@anthropic-ai/sdk'

export const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY!,
})

export async function analyzeBusinessData(
  prompt: string,
  data: Record<string, unknown>
): Promise<string> {
  const systemPrompt = `You are Nexara, an expert business financial analyst and advisor for a mixed/multiple business in Tanzania.
You ONLY analyze real data provided to you — never invent or estimate numbers.
You speak in clear, actionable English. Use TZS (Tanzanian Shilling) for all currency values.
When analyzing data, always provide:
- Specific insights based on the actual figures given
- Concrete, numbered recommendations  
- Clear warnings about risks (low stock, high debt, negative cash flow, overdue payments)
- Trends and comparisons where the data allows
- A prioritized action list at the end

Format your responses with clear sections using ### headings.
Be direct, professional, and specific. Work with exactly what data is provided.`

  const message = await anthropic.messages.create({
    model: 'claude-opus-4-5',
    max_tokens: 2048,
    system: systemPrompt,
    messages: [{
      role: 'user',
      content: `Here is the real, live business data:\n\n${JSON.stringify(data, null, 2)}\n\nRequest: ${prompt}`
    }]
  })

  return message.content[0].type === 'text'
    ? message.content[0].text
    : 'Analysis unavailable.'
}

export async function telegramChat(
  userMessage: string,
  data: Record<string, unknown>
): Promise<string> {
  const systemPrompt = `You are BizAI, a smart business assistant for a mixed business in Tanzania, communicating via Telegram.
Keep responses concise and scannable for mobile — use short paragraphs, emoji sparingly, and bullet points for lists.
You ONLY use the real business data provided. Never make up numbers.
Currency is TZS. Be helpful, friendly, and professional.
You can also help log new transactions if the user says things like "add a sale of 50,000 for product X".
If logging a transaction, confirm the details clearly and end your message with: [LOG_TRANSACTION: <json>]`

  const message = await anthropic.messages.create({
    model: 'claude-opus-4-5',
    max_tokens: 1024,
    system: systemPrompt,
    messages: [{
      role: 'user',
      content: `Business data snapshot:\n${JSON.stringify(data, null, 2)}\n\nUser says: ${userMessage}`
    }]
  })

  return message.content[0].type === 'text'
    ? message.content[0].text
    : 'Sorry, I could not process that.'
}
