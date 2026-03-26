'use client'
import { useState } from 'react'

const COMMANDS = [
  { cmd: '/start', desc: 'Initialize the bot and get a welcome message' },
  { cmd: 'What is my profit this month?', desc: 'Get real-time profit from your logged data' },
  { cmd: 'How much do I owe?', desc: 'Summary of all outstanding debts' },
  { cmd: 'Show my cash flow', desc: 'Cash position and flow analysis' },
  { cmd: 'What items are low in stock?', desc: 'Inventory alert check' },
  { cmd: 'Add a sale of 200000 for electronics to Client A', desc: 'Log a new sale directly via chat' },
  { cmd: 'Generate a P&L report', desc: 'Full profit & loss report in Telegram' },
  { cmd: 'What are my top expenses?', desc: 'Expense breakdown ranked by amount' },
  { cmd: 'Am I growing compared to last month?', desc: 'Month-over-month growth analysis' },
  { cmd: 'What should I focus on this week?', desc: 'AI-powered priority recommendations' },
  { cmd: 'What is my debt health score?', desc: 'Debt analysis and advice' },
  { cmd: 'Which stock should I reorder first?', desc: 'Inventory restock priority list' },
]

export default function TelegramPage() {
  const [step, setStep] = useState<'setup' | 'connected'>('setup')
  const [token, setToken] = useState('')
  const [chatId, setChatId] = useState('')
  const [error, setError] = useState('')
  const [connecting, setConnecting] = useState(false)

  const connect = async () => {
    if (!token) { setError('Please enter your bot token'); return }
    setConnecting(true)
    setError('')
    const webhookUrl = `${window.location.origin}/api/telegram`
    const res = await fetch(
      `/api/telegram?token=${encodeURIComponent(token)}&webhookUrl=${encodeURIComponent(webhookUrl)}${chatId ? `&chatId=${chatId}` : ''}`
    )
    const data = await res.json()
    if (data.telegram?.ok) {
      setStep('connected')
    } else {
      setError('Failed to connect. Please check your bot token and try again.')
    }
    setConnecting(false)
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Telegram Bot</div>
          <div className="page-sub">Chat with your business AI directly from Telegram</div>
        </div>
      </div>

      <div className="two-col" style={{ alignItems: 'start' }}>
        <div>
          {step === 'connected' ? (
            <div className="card">
              <div className="card-header" style={{ background: 'var(--nx-green-dim)' }}>
                <h3 style={{ color: 'var(--nx-green)' }}>✓ Bot Connected!</h3>
              </div>
              <div className="card-body">
                <div style={{ fontSize: 14, lineHeight: 1.7, marginBottom: '1rem' }}>
                  Your Telegram bot is now live. Open Telegram, find your bot, and send <strong>/start</strong> to begin.
                </div>
                <div style={{ background: 'var(--nx-bg)', border: '0.5px solid var(--nx-border)', borderRadius: 'var(--radius-md)', padding: '1rem', fontSize: 12, fontFamily: 'var(--nx-mono)' }}>
                  Webhook: <span suppressHydrationWarning>{typeof window !== 'undefined' ? window.location.origin : ''}</span>/api/telegram<br />
                  Status: <span style={{ color: 'var(--nx-green)' }}>Active ✓</span>
                </div>
                <button className="btn" style={{ marginTop: '1rem' }} onClick={() => setStep('setup')}>
                  Reconfigure bot
                </button>
              </div>
            </div>
          ) : (
            <div className="card">
              <div className="card-header"><h3>Connect Your Telegram Bot</h3></div>
              <div className="card-body">
                <div style={{ marginBottom: '1.5rem' }}>
                  {[
                    { n: 1, title: 'Open Telegram and search for @BotFather', detail: 'BotFather is the official bot that creates other bots' },
                    { n: 2, title: 'Send /newbot to BotFather', detail: 'Choose a name e.g. "MyBusiness AI" and a username ending in "bot"' },
                    { n: 3, title: 'Copy the API token BotFather gives you', detail: 'It looks like: 123456789:AABBCCddEEff...' },
                    { n: 4, title: 'Paste your token below and click Connect', detail: 'Your bot will instantly have access to your business data' },
                  ].map(s => (
                    <div key={s.n} style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
                      <div style={{
                        width: 26, height: 26, borderRadius: '50%',
                        background: 'var(--nx-blue-dim)', color: 'var(--nx-blue)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: 12, fontWeight: 700, flexShrink: 0,
                      }}>{s.n}</div>
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 600 }}>{s.title}</div>
                        <div style={{ fontSize: 12, color: 'var(--nx-text2)', marginTop: 2 }}>{s.detail}</div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="form-group">
                  <label className="form-label">Bot Token *</label>
                  <input type="password" placeholder="123456789:AABBCCddEEffGGhh..." value={token} onChange={e => setToken(e.target.value)} />
                </div>
                <div className="form-group">
                  <label className="form-label">Your Telegram Chat ID (optional)</label>
                  <input type="text" placeholder="Message @userinfobot on Telegram to get your Chat ID" value={chatId} onChange={e => setChatId(e.target.value)} />
                </div>

                {error && (
                  <div className="alert-bar danger" style={{ marginBottom: '1rem' }}>
                    <span>✕</span> {error}
                  </div>
                )}

                <button
                  className="btn btn-primary"
                  style={{ width: '100%', justifyContent: 'center', padding: 10 }}
                  onClick={connect}
                  disabled={connecting}
                >
                  {connecting ? 'Connecting...' : 'Connect Telegram Bot'}
                </button>
              </div>
            </div>
          )}

          <div className="card" style={{ marginTop: '1rem' }}>
            <div className="card-header"><h3>Required Environment Variables</h3></div>
            <div className="card-body">
              <div style={{ fontSize: 12, color: 'var(--nx-text2)', marginBottom: '0.75rem' }}>
                Make sure these are set in your <strong>.env.local</strong> file:
              </div>
              {[
                { key: 'DATABASE_URL', desc: 'From Supabase or Neon' },
                { key: 'ANTHROPIC_API_KEY', desc: 'From console.anthropic.com' },
                { key: 'TELEGRAM_BOT_TOKEN', desc: 'From @BotFather on Telegram' },
              ].map(e => (
                <div key={e.key} style={{ marginBottom: 10, padding: '8px 10px', background: 'var(--nx-bg)', borderRadius: 'var(--radius-md)', borderLeft: '2px solid var(--nx-blue)' }}>
                  <div style={{ fontFamily: 'var(--nx-mono)', fontSize: 12, fontWeight: 600 }}>{e.key}</div>
                  <div style={{ fontSize: 11, color: 'var(--nx-text2)', marginTop: 2 }}>{e.desc}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div>
          <div className="card" style={{ marginBottom: '1rem' }}>
            <div className="card-header"><h3>Chat Preview</h3></div>
            <div className="card-body" style={{ padding: 0 }}>
              <div style={{ background: 'var(--nx-surface2)', padding: '1rem', borderRadius: '0 0 var(--radius-lg) var(--radius-lg)' }}>
                {[
                  { from: 'user', text: "What's my profit this month?" },
                  { from: 'bot', text: '📊 This Month\'s Profit\n\nSales: TZS 1,295,000\nExpenses: TZS 1,090,000\n\nNet Profit: TZS 205,000 ✅\nMargin: 15.8%' },
                  { from: 'user', text: 'Add a sale of 350000 for electronics' },
                  { from: 'bot', text: '✅ Sale logged!\n\nAmount: TZS 350,000\nCategory: Electronics\nDate: Today' },
                ].map((m, i) => (
                  <div key={i} style={{ display: 'flex', justifyContent: m.from === 'user' ? 'flex-end' : 'flex-start', marginBottom: 8 }}>
                    <div style={{
                      maxWidth: '75%',
                      background: m.from === 'user' ? 'var(--nx-green-dim)' : 'var(--nx-surface)',
                      borderRadius: m.from === 'user' ? '12px 12px 0 12px' : '12px 12px 12px 0',
                      padding: '8px 12px', fontSize: 12, lineHeight: 1.5, color: 'var(--nx-text)',
                      whiteSpace: 'pre-line', boxShadow: '0 1px 2px rgba(0,0,0,0.06)',
                    }}>
                      {m.text}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-header"><h3>What to ask your bot</h3></div>
            <div>
              {COMMANDS.map((c, i) => (
                <div key={i} style={{ padding: '10px 1.25rem', borderBottom: i < COMMANDS.length - 1 ? '0.5px solid var(--nx-border)' : 'none', display: 'flex', gap: 12 }}>
                  <span style={{ fontSize: 14, color: 'var(--nx-blue)', flexShrink: 0 }}>✈</span>
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 600, fontFamily: 'var(--nx-mono)' }}>{c.cmd}</div>
                    <div style={{ fontSize: 11, color: 'var(--nx-text2)', marginTop: 2 }}>{c.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}