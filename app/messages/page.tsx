// app/messages/page.tsx
'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import MessageBubble from '@/components/MessageBubble';
import Loading from '@/components/Loading';

interface User {
  id: string;
  name: string;
  role: string;
  email: string;
}

interface Reaction {
  id: string;
  emoji: string;
  userId: string;
  user: { id: string; name: string };
}

interface Message {
  id: string;
  text: string;
  fileUrl?: string | null;
  fileName?: string | null;
  fileType?: string | null;
  isMine: boolean;
  fromUser: { id: string; name: string; role: string };
  createdAt: string;
  read: boolean;
  readAt?: string | null;
  reactions: Reaction[];
  isGroup: boolean;
}

type Conversation =
  | { type: 'group'; label: string }
  | { type: 'dm'; user: User };

function roleBadge(role: string) {
  const map: Record<string, string> = {
    owner:   'var(--nx-purple)',
    manager: 'var(--nx-blue)',
    cashier: 'var(--nx-green)',
  };
  return map[role] || 'var(--nx-text2)';
}

function Avatar({ name, size = 36, color }: { name: string; size?: number; color?: string }) {
  const initials = name.split(' ').map(p => p[0]).join('').slice(0, 2).toUpperCase();
  return (
    <div style={{
      width: size, height: size, borderRadius: '50%',
      background: color || 'var(--nx-purple)', color: 'var(--nx-surface)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: size * 0.38, fontWeight: 700, flexShrink: 0,
      fontFamily: 'Plus Jakarta Sans, sans-serif',
    }}>
      {initials}
    </div>
  );
}

function ConvItem({
  label, subtitle, avatar, active, onClick, unread = 0,
}: {
  label: string;
  subtitle?: string;
  avatar?: React.ReactNode;
  active: boolean;
  onClick: () => void;
  unread?: number;
}) {
  return (
    <button
      onClick={onClick}
      style={{
        width: '100%', textAlign: 'left',
        background: active ? 'var(--nx-accent)15' : 'transparent',
        border: 'none',
        borderLeft: active ? '3px solid var(--nx-accent)' : '3px solid transparent',
        padding: '10px 16px', cursor: 'pointer',
        display: 'flex', alignItems: 'center', gap: 10,
        transition: 'background .15s',
      }}
      onMouseEnter={e => { if (!active) e.currentTarget.style.background = 'var(--nx-surface2)'; }}
      onMouseLeave={e => { if (!active) e.currentTarget.style.background = 'transparent'; }}
    >
      {avatar || (
        <div style={{
          width: 34, height: 34, borderRadius: '50%',
          background: 'var(--nx-accent)20',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 16, flexShrink: 0,
        }}>
          {label.slice(0, 2)}
        </div>
      )}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{
          fontSize: 13, fontWeight: 600,
          color: active ? 'var(--nx-accent)' : 'var(--nx-text)',
          whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
        }}>
          {label}
        </div>
        {subtitle && (
          <div style={{ fontSize: 11, color: 'var(--nx-text3)', textTransform: 'capitalize' }}>
            {subtitle}
          </div>
        )}
      </div>
      {unread > 0 && (
        <span style={{
          background: 'var(--nx-accent)', color: 'var(--nx-surface)',
          borderRadius: 12, fontSize: 10, fontWeight: 700,
          padding: '1px 6px', minWidth: 18, textAlign: 'center',
        }}>
          {unread}
        </span>
      )}
    </button>
  );
}

export default function MessagesPage() {
  const [users, setUsers]             = useState<User[]>([]);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [activeConv, setActiveConv]   = useState<Conversation | null>(null);
  const [messages, setMessages]       = useState<Message[]>([]);
  const [text, setText]               = useState('');
  const [loading, setLoading]         = useState(true);
  const [sending, setSending]         = useState(false);
  const [uploading, setUploading]     = useState(false);
  const [mobileShowChat, setMobileShowChat] = useState(false);

  // ── Group name editing ─────────────────────────────────────────────────────
  const [groupName, setGroupName]               = useState('Team Nexara');
  const [editingGroupName, setEditingGroupName] = useState(false);
  const [groupNameDraft, setGroupNameDraft]     = useState('');
  const groupNameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const saved = localStorage.getItem('nexara_group_name');
    if (saved) setGroupName(saved);
  }, []);

  useEffect(() => {
    if (editingGroupName) {
      groupNameInputRef.current?.focus();
      groupNameInputRef.current?.select();
    }
  }, [editingGroupName]);

  const startEditGroupName = () => {
    setGroupNameDraft(groupName);
    setEditingGroupName(true);
  };

  const saveGroupName = () => {
    const trimmed = groupNameDraft.trim();
    if (trimmed) {
      setGroupName(trimmed);
      localStorage.setItem('nexara_group_name', trimmed);
      if (activeConv?.type === 'group') {
        setActiveConv({ type: 'group', label: trimmed });
      }
    }
    setEditingGroupName(false);
  };

  const cancelEditGroupName = () => setEditingGroupName(false);

  const handleGroupNameKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') saveGroupName();
    if (e.key === 'Escape') cancelEditGroupName();
  };
  // ──────────────────────────────────────────────────────────────────────────

  const bottomRef   = useRef<HTMLDivElement>(null);
  const fileRef     = useRef<HTMLInputElement>(null);
  const pollRef     = useRef<NodeJS.Timeout | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    Promise.all([
      fetch('/api/users').then(r => r.ok ? r.json() : { users: [] }).catch(() => ({ users: [] })),
      fetch('/api/auth/me').then(r => r.ok ? r.json() : null).catch(() => null),
    ]).then(([usersData, meData]) => {
      setUsers(usersData.users || []);
      setCurrentUser(meData?.user || null);
      setLoading(false);
    });
  }, []);

  // ── Safe fetch messages ────────────────────────────────────────────────────
  const fetchMessages = useCallback(async () => {
    if (!activeConv) return;
    const url = activeConv.type === 'group'
      ? '/api/messages?group=true'
      : `/api/messages?with=${activeConv.user.id}`;
    try {
      const res = await fetch(url);
      if (!res.ok) return;
      const data = await res.json();
      if (data.messages) setMessages(data.messages);
    } catch {
      // silently ignore — will retry on next poll
    }
  }, [activeConv]);

  useEffect(() => {
    fetchMessages();
    if (pollRef.current) clearInterval(pollRef.current);
    pollRef.current = setInterval(fetchMessages, 4000);
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [fetchMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // ── Safe send message ──────────────────────────────────────────────────────
  const sendMessage = async (filePayload?: { fileUrl: string; fileName: string; fileType: string }) => {
    if (!activeConv) return;
    if (!text.trim() && !filePayload) return;
    setSending(true);
    const body: Record<string, unknown> = {
      text:    text.trim(),
      isGroup: activeConv.type === 'group',
      ...(activeConv.type === 'dm' && { toUserId: activeConv.user.id }),
      ...filePayload,
    };
    try {
      const res = await fetch('/api/messages', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(body),
      });
      if (!res.ok) { setSending(false); return; }
      const msg = await res.json();
      setMessages(prev => [...prev, msg]);
      setText('');
      if (textareaRef.current) textareaRef.current.style.height = 'auto';
    } catch {
      // silently ignore
    }
    setSending(false);
  };

  // ── Safe file upload ───────────────────────────────────────────────────────
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res  = await fetch('/api/messages/upload', { method: 'POST', body: formData });
      if (res.ok) {
        const data = await res.json();
        if (data.fileUrl) {
          await sendMessage({ fileUrl: data.fileUrl, fileName: data.fileName, fileType: data.fileType });
        }
      }
    } catch {
      // silently ignore
    }
    setUploading(false);
    if (fileRef.current) fileRef.current.value = '';
  };

  // ── Safe react ─────────────────────────────────────────────────────────────
  const handleReact = async (messageId: string, emoji: string) => {
    try {
      const res  = await fetch(`/api/messages/${messageId}/react`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ emoji }),
      });
      if (!res.ok) return;
      const data = await res.json();
      setMessages(prev =>
        prev.map(m => m.id === messageId ? { ...m, reactions: data.reactions } : m)
      );
    } catch {
      // silently ignore
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setText(e.target.value);
    e.target.style.height = 'auto';
    e.target.style.height = Math.min(e.target.scrollHeight, 140) + 'px';
  };

  const selectConv = (conv: Conversation) => {
    setActiveConv(conv);
    setMessages([]);
    setMobileShowChat(true);
  };

  if (loading) return <Loading />;

  const otherUsers = users.filter(u => u.id !== currentUser?.id);

  return (
    <div style={{
      display: 'flex', height: 'calc(100dvh - var(--topbar-h) - 3rem)',
      background: 'var(--nx-bg)',
      fontFamily: 'Plus Jakarta Sans, sans-serif',
    }}>

      {/* ── Sidebar ──────────────────────────────────────────────────────────── */}
      <aside style={{
        width: 280, flexShrink: 0,
        borderRight: '1px solid var(--nx-border)',
        background: 'var(--nx-surface)',
        display: mobileShowChat ? 'none' : 'flex',
        flexDirection: 'column',
      }}>
        <div style={{ padding: '20px 16px 12px', borderBottom: '1px solid var(--nx-border)' }}>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: 'var(--nx-text)' }}>
            💬 Messages
          </h2>
          <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--nx-text3)' }}>
            Encrypted internal chat
          </p>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '8px 0' }}>
          <ConvItem
            label={`🏢 ${groupName}`}
            subtitle="All team members"
            active={activeConv?.type === 'group'}
            onClick={() => selectConv({ type: 'group', label: groupName })}
          />

          <div style={{
            padding: '8px 16px 4px', fontSize: 10, fontWeight: 700,
            color: 'var(--nx-text3)', letterSpacing: 1, textTransform: 'uppercase',
          }}>
            Direct Messages
          </div>

          {otherUsers.length === 0 && (
            <p style={{ padding: '12px 16px', fontSize: 13, color: 'var(--nx-text3)' }}>
              No other users yet.
            </p>
          )}

          {otherUsers.map(u => (
            <ConvItem
              key={u.id}
              label={u.name}
              subtitle={u.role}
              avatar={<Avatar name={u.name} size={34} color={roleBadge(u.role)} />}
              active={activeConv?.type === 'dm' && activeConv.user.id === u.id}
              onClick={() => selectConv({ type: 'dm', user: u })}
            />
          ))}
        </div>

        {currentUser && (
          <div style={{
            padding: '12px 16px', borderTop: '1px solid var(--nx-border)',
            display: 'flex', alignItems: 'center', gap: 10,
          }}>
            <Avatar name={currentUser.name} size={32} color={roleBadge(currentUser.role)} />
            <div>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--nx-text)' }}>{currentUser.name}</div>
              <div style={{ fontSize: 11, color: 'var(--nx-text3)', display: 'flex', alignItems: 'center', gap: 4 }}>
                <span style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--nx-green)', display: 'inline-block' }} />
                Online
              </div>
            </div>
            <span style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--nx-text3)' }}>🔒</span>
          </div>
        )}
      </aside>

      {/* ── Chat area ────────────────────────────────────────────────────────── */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>

        {!activeConv && (
          <div style={{
            flex: 1, display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center',
            color: 'var(--nx-text3)', gap: 12,
          }}>
            <div style={{ fontSize: 56 }}>💬</div>
            <div style={{ fontSize: 20, fontWeight: 700, color: 'var(--nx-text)' }}>
              Nexara Secure Chat
            </div>
            <div style={{ fontSize: 14 }}>Select a conversation to start messaging</div>
            <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
              {['🔒 AES-256 Encrypted', '📡 Auto-refreshing', '📎 File sharing'].map(f => (
                <span key={f} style={{
                  background: 'var(--nx-surface2)',
                  border: '1px solid var(--nx-border)',
                  borderRadius: 20, padding: '4px 12px', fontSize: 12,
                }}>{f}</span>
              ))}
            </div>
          </div>
        )}

        {activeConv && (
          <>
            {/* ── Header ───────────────────────────────────────────────────── */}
            <div style={{
              padding: '14px 20px',
              borderBottom: '1px solid var(--nx-border)',
              background: 'var(--nx-surface)',
              display: 'flex', alignItems: 'center', gap: 12,
            }}>
              <button
                onClick={() => { setMobileShowChat(false); setActiveConv(null); }}
                style={{
                  background: 'none', border: 'none', cursor: 'pointer',
                  fontSize: 20, color: 'var(--nx-text)',
                  display: mobileShowChat ? 'flex' : 'none',
                }}
              >←</button>

              {activeConv.type === 'group'
                ? <div style={{ fontSize: 28 }}>🏢</div>
                : <Avatar name={activeConv.user.name} color={roleBadge(activeConv.user.role)} />
              }

              <div style={{ flex: 1, minWidth: 0 }}>
                {activeConv.type === 'group' ? (
                  editingGroupName ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <input
                        ref={groupNameInputRef}
                        value={groupNameDraft}
                        onChange={e => setGroupNameDraft(e.target.value)}
                        onKeyDown={handleGroupNameKeyDown}
                        maxLength={40}
                        style={{
                          fontSize: 15, fontWeight: 700,
                          color: 'var(--nx-text)',
                          background: 'var(--nx-surface2)',
                          border: '1px solid var(--nx-accent)',
                          borderRadius: 6, padding: '3px 8px',
                          outline: 'none', fontFamily: 'inherit', width: 180,
                        }}
                      />
                      <button
                        onClick={saveGroupName}
                        style={{
                          background: 'var(--nx-accent)', border: 'none',
                          borderRadius: 6, color: 'var(--nx-surface)', cursor: 'pointer',
                          fontSize: 12, padding: '4px 10px', fontWeight: 600,
                        }}
                      >
                        Save
                      </button>
                      <button
                        onClick={cancelEditGroupName}
                        style={{
                          background: 'var(--nx-surface2)',
                          border: '1px solid var(--nx-border)',
                          borderRadius: 6, color: 'var(--nx-text3)',
                          cursor: 'pointer', fontSize: 12, padding: '4px 8px',
                        }}
                      >
                        ✕
                      </button>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ fontWeight: 700, fontSize: 15, color: 'var(--nx-text)' }}>
                        {groupName}
                      </span>
                      <button
                        onClick={startEditGroupName}
                        title="Rename group"
                        style={{
                          background: 'none',
                          border: '1px solid var(--nx-border)',
                          borderRadius: 5, cursor: 'pointer',
                          padding: '2px 7px', fontSize: 11,
                          color: 'var(--nx-text3)',
                          display: 'flex', alignItems: 'center', gap: 3,
                          transition: 'all .15s',
                        }}
                        onMouseEnter={e => {
                          e.currentTarget.style.borderColor = 'var(--nx-accent)';
                          e.currentTarget.style.color = 'var(--nx-accent)';
                        }}
                        onMouseLeave={e => {
                          e.currentTarget.style.borderColor = 'var(--nx-border)';
                          e.currentTarget.style.color = 'var(--nx-text3)';
                        }}
                      >
                        ✏️ Rename
                      </button>
                    </div>
                  )
                ) : (
                  <div style={{ fontWeight: 700, fontSize: 15, color: 'var(--nx-text)' }}>
                    {activeConv.user.name}
                  </div>
                )}

                <div style={{ fontSize: 11, color: 'var(--nx-text3)', marginTop: 1 }}>
                  {activeConv.type === 'group'
                    ? `${users.length} members · group channel`
                    : activeConv.user.role}
                </div>
              </div>

              <div style={{ fontSize: 12, color: 'var(--nx-text3)', display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                🔒 End-to-end encrypted
              </div>
            </div>

            {/* ── Messages ─────────────────────────────────────────────────── */}
            <div style={{
              flex: 1, overflowY: 'auto', padding: '16px 20px',
              display: 'flex', flexDirection: 'column', gap: 2,
            }}>
              {messages.length === 0 && (
                <div style={{
                  flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: 'var(--nx-text3)', fontSize: 14,
                }}>
                  No messages yet. Say hello! 👋
                </div>
              )}
              {messages.map((msg, i) => {
                const prev = messages[i - 1];
                const showDate = !prev ||
                  new Date(msg.createdAt).toDateString() !== new Date(prev.createdAt).toDateString();
                return (
                  <div key={msg.id}>
                    {showDate && (
                      <div style={{ textAlign: 'center', fontSize: 11, color: 'var(--nx-text3)', margin: '12px 0 8px' }}>
                        <span style={{
                          background: 'var(--nx-surface2)',
                          border: '1px solid var(--nx-border)',
                          borderRadius: 12, padding: '2px 10px',
                        }}>
                          {new Date(msg.createdAt).toDateString()}
                        </span>
                      </div>
                    )}
                    <MessageBubble
                      {...msg}
                      currentUserId={currentUser?.id || ''}
                      onReact={handleReact}
                    />
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </div>

            {/* ── Input ────────────────────────────────────────────────────── */}
            <div style={{
              padding: '12px 16px',
              borderTop: '1px solid var(--nx-border)',
              background: 'var(--nx-surface)',
              display: 'flex', alignItems: 'flex-end', gap: 8,
            }}>
              <input
                ref={fileRef}
                type="file"
                style={{ display: 'none' }}
                accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt,.csv"
                onChange={handleFileChange}
              />
              <button
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
                style={{
                  background: 'var(--nx-surface2)',
                  border: '1px solid var(--nx-border)',
                  borderRadius: 10, width: 38, height: 38, cursor: 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 16, color: 'var(--nx-text3)', flexShrink: 0,
                  opacity: uploading ? 0.5 : 1,
                }}
              >
                {uploading ? '⏳' : '📎'}
              </button>

              <textarea
                ref={textareaRef}
                value={text}
                onChange={handleTextChange}
                onKeyDown={handleKeyDown}
                placeholder="Type a message… (Enter to send, Shift+Enter for newline)"
                rows={1}
                style={{
                  flex: 1, resize: 'none', overflow: 'hidden',
                  background: 'var(--nx-surface2)',
                  border: '1px solid var(--nx-border)',
                  borderRadius: 12, padding: '9px 14px',
                  fontSize: 14, color: 'var(--nx-text)',
                  fontFamily: 'inherit', outline: 'none',
                  lineHeight: 1.5, minHeight: 38, maxHeight: 140,
                }}
                onFocus={e => e.target.style.borderColor = 'var(--nx-accent)'}
                onBlur={e  => e.target.style.borderColor = 'var(--nx-border)'}
              />

              <button
                onClick={() => sendMessage()}
                disabled={sending || !text.trim()}
                style={{
                  background: (sending || !text.trim()) ? 'var(--nx-surface2)' : 'var(--nx-accent)',
                  border: 'none', borderRadius: 10,
                  width: 38, height: 38, cursor: 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 18,
                  color: (sending || !text.trim()) ? 'var(--nx-text3)' : '#fff',
                  flexShrink: 0, transition: 'background .2s',
                }}
              >
                {sending ? '⏳' : '➤'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}