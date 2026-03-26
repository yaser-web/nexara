// components/MessageBubble.tsx
'use client';

import { useState } from 'react';
import { format, isToday, isYesterday } from 'date-fns';

const EMOJI_CHOICES = ['👍', '❤️', '😂', '😮', '😢', '🔥'];

interface Reaction {
  id: string;
  emoji: string;
  userId: string;
  user: { id: string; name: string };
}

interface MessageBubbleProps {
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
  currentUserId: string;
  isGroup: boolean;
  onReact: (messageId: string, emoji: string) => void;
}

function formatTime(iso: string) {
  const d = new Date(iso);
  if (isToday(d))     return format(d, 'HH:mm');
  if (isYesterday(d)) return `Yesterday ${format(d, 'HH:mm')}`;
  return format(d, 'dd MMM, HH:mm');
}

function groupReactions(reactions: Reaction[]) {
  const map: Record<string, { count: number; users: string[]; isMine: boolean }> = {};
  for (const r of reactions) {
    if (!map[r.emoji]) map[r.emoji] = { count: 0, users: [], isMine: false };
    map[r.emoji].count++;
    map[r.emoji].users.push(r.user.name);
  }
  return map;
}

export default function MessageBubble({
  id, text, fileUrl, fileName, fileType,
  isMine, fromUser, createdAt, read, readAt,
  reactions, currentUserId, isGroup, onReact,
}: MessageBubbleProps) {
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const grouped = groupReactions(reactions);
  const isImage = fileType?.startsWith('image/');

  // ── Bubble background ─────────────────────────────────────────────────
  // "Mine" → accent gradient (intentional brand color); "Theirs" → surface var
  const bubbleBackground = isMine
    ? 'linear-gradient(135deg, #6C63FF 0%, #8B5CF6 60%, #A78BFA 100%)'
    : 'var(--nx-surface2)';

  const bubbleBorder = isMine
    ? '1px solid rgba(255,255,255,0.12)'
    : '1px solid var(--nx-border)';

  const bubbleBoxShadow = isMine
    ? '0 2px 12px rgba(108,99,255,0.28), inset 0 1px 0 rgba(255,255,255,0.14)'
    : '0 2px 8px rgba(0,0,0,0.06)';

  return (
    <div
      className={`nx-msg-row ${isMine ? 'nx-msg-mine' : 'nx-msg-theirs'}`}
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: isMine ? 'flex-end' : 'flex-start',
          marginBottom: 4,
        }}
      >

        {/* ── Sender name ─────────────────────────────────────────────── */}
        {!isMine && (
          <span
            style={{
              fontSize: 11,
              color: 'var(--nx-text-muted)',
              marginBottom: 3,
              marginLeft: 4,
              fontFamily: 'var(--nx-font)',
              letterSpacing: '-0.01em',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              padding: '2px 0',
              transition: 'background 0.15s',
              borderRadius: 6,
            }}
          >
            <span style={{ fontWeight: 600, color: 'var(--nx-text)' }}>
              {fromUser.name}
            </span>
            <span style={{ opacity: 0.4 }}>·</span>
            <span style={{ opacity: 0.45 }}>{fromUser.role}</span>
          </span>
        )}

        <div style={{ position: 'relative', maxWidth: '72%' }}>

          {/* ── Bubble ──────────────────────────────────────────────── */}
          <div
            className="nx-msg-bubble"
            style={{
              background: bubbleBackground,
              backdropFilter: isMine ? 'none' : 'blur(16px)',
              WebkitBackdropFilter: isMine ? 'none' : 'blur(16px)',
              color: isMine ? '#fff' : 'var(--nx-text)',
              borderRadius: isMine ? '18px 18px 5px 18px' : '18px 18px 18px 5px',
              border: bubbleBorder,
              padding: '10px 14px',
              wordBreak: 'break-word',
              boxShadow: bubbleBoxShadow,
              cursor: 'default',
              transition: 'box-shadow 0.15s',
            }}
            onMouseEnter={() => setShowEmojiPicker(true)}
            onMouseLeave={() => setShowEmojiPicker(false)}
          >

            {/* ── Image attachment ──────────────────────────────────── */}
            {fileUrl && isImage && (
              <a href={fileUrl} target="_blank" rel="noopener noreferrer">
                <img
                  src={fileUrl}
                  alt={fileName || 'attachment'}
                  style={{
                    maxWidth: 240,
                    maxHeight: 200,
                    borderRadius: 12,
                    display: 'block',
                    marginBottom: text ? 8 : 0,
                    boxShadow: '0 2px 12px rgba(0,0,0,0.12)',
                    border: '1px solid var(--nx-border)',
                  }}
                />
              </a>
            )}

            {/* ── File attachment (non-image) ───────────────────────── */}
            {fileUrl && !isImage && (
              <a
                href={fileUrl}
                download={fileName}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  background: 'var(--nx-surface2)',
                  backdropFilter: 'blur(8px)',
                  WebkitBackdropFilter: 'blur(8px)',
                  borderRadius: 10,
                  padding: '8px 12px',
                  marginBottom: text ? 8 : 0,
                  color: 'inherit',
                  textDecoration: 'none',
                  fontSize: 13,
                  border: '1px solid var(--nx-border)',
                  transition: 'background 0.15s',
                }}
                onMouseEnter={e => (e.currentTarget.style.background = 'var(--nx-border)')}
                onMouseLeave={e => (e.currentTarget.style.background = 'var(--nx-surface2)')}
              >
                {/* File icon */}
                <svg width="18" height="18" viewBox="0 0 18 18" fill="none" style={{ flexShrink: 0, opacity: 0.75 }}>
                  <path d="M4 2h7l4 4v10a1 1 0 01-1 1H4a1 1 0 01-1-1V3a1 1 0 011-1z" stroke="currentColor" strokeWidth="1.2" fill="none"/>
                  <path d="M10 2v4h4" stroke="currentColor" strokeWidth="1.2"/>
                </svg>
                <span style={{ fontWeight: 500, fontSize: 12 }}>{fileName || 'Download file'}</span>
              </a>
            )}

            {/* ── Message text ─────────────────────────────────────── */}
            {text && (
              <span style={{
                fontSize: 14,
                lineHeight: 1.55,
                fontFamily: 'var(--nx-font)',
                letterSpacing: '-0.005em',
              }}>
                {text}
              </span>
            )}

            {/* ── Emoji picker on hover ─────────────────────────────── */}
            {showEmojiPicker && (
              <div
                style={{
                  position: 'absolute',
                  [isMine ? 'left' : 'right']: 0,
                  bottom: 'calc(100% + 6px)',
                  background: 'var(--nx-surface)',
                  backdropFilter: 'blur(20px)',
                  WebkitBackdropFilter: 'blur(20px)',
                  border: '1px solid var(--nx-border)',
                  borderRadius: 28,
                  padding: '5px 9px',
                  display: 'flex',
                  gap: 2,
                  boxShadow: 'var(--nx-shadow-lg)',
                  zIndex: 20,
                  whiteSpace: 'nowrap',
                  animation: 'nxEmojiPickerIn 0.18s cubic-bezier(0.34,1.56,0.64,1) both',
                }}
                onMouseEnter={() => setShowEmojiPicker(true)}
                onMouseLeave={() => setShowEmojiPicker(false)}
              >
                {EMOJI_CHOICES.map(e => (
                  <button
                    key={e}
                    onClick={() => { onReact(id, e); setShowEmojiPicker(false); }}
                    style={{
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      fontSize: 18,
                      padding: '3px 4px',
                      borderRadius: 8,
                      transition: 'transform 0.12s, background 0.12s',
                      lineHeight: 1,
                    }}
                    onMouseEnter={ev => {
                      ev.currentTarget.style.transform = 'scale(1.3) translateY(-2px)'
                      ev.currentTarget.style.background = 'var(--nx-surface2)'
                    }}
                    onMouseLeave={ev => {
                      ev.currentTarget.style.transform = 'scale(1) translateY(0)'
                      ev.currentTarget.style.background = 'none'
                    }}
                    title={e}
                  >
                    {e}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* ── Reactions row ────────────────────────────────────────── */}
          {Object.keys(grouped).length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 5 }}>
              {Object.entries(grouped).map(([emoji, info]) => (
                <button
                  key={emoji}
                  onClick={() => onReact(id, emoji)}
                  title={info.users.join(', ')}
                  style={{
                    background: info.isMine
                      ? 'var(--nx-accent-dim)'
                      : 'var(--nx-surface2)',
                    backdropFilter: 'blur(8px)',
                    WebkitBackdropFilter: 'blur(8px)',
                    border: `1px solid ${info.isMine ? 'var(--nx-accent)' : 'var(--nx-border)'}`,
                    borderRadius: 14,
                    padding: '2px 8px',
                    cursor: 'pointer',
                    fontSize: 13,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                    color: 'var(--nx-text)',
                    transition: 'all 0.15s',
                    boxShadow: info.isMine
                      ? '0 0 8px var(--nx-accent-dim)'
                      : 'none',
                  }}
                  onMouseEnter={ev => {
                    ev.currentTarget.style.background = info.isMine
                      ? 'var(--nx-accent-dim)'
                      : 'var(--nx-border)'
                    ev.currentTarget.style.transform = 'translateY(-1px)'
                  }}
                  onMouseLeave={ev => {
                    ev.currentTarget.style.background = info.isMine
                      ? 'var(--nx-accent-dim)'
                      : 'var(--nx-surface2)'
                    ev.currentTarget.style.transform = 'translateY(0)'
                  }}
                >
                  {emoji}{' '}
                  <span style={{
                    fontSize: 11,
                    fontWeight: 600,
                    color: info.isMine ? 'var(--nx-accent2)' : 'var(--nx-text-muted)',
                    fontFamily: 'var(--nx-font)',
                  }}>
                    {info.count}
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* ── Timestamp + read receipt ─────────────────────────────── */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: 4,
            justifyContent: isMine ? 'flex-end' : 'flex-start',
            marginTop: 4,
          }}>
            <span style={{
              fontSize: 10,
              color: 'var(--nx-text-muted)',
              fontFamily: 'var(--nx-font)',
              letterSpacing: '0.01em',
              opacity: 0.65,
            }}>
              {formatTime(createdAt)}
            </span>
            {isMine && (
              <span
                style={{
                  fontSize: 11,
                  color: read ? 'var(--nx-accent)' : 'var(--nx-text-muted)',
                  fontWeight: 600,
                  // Subtle animation when freshly read
                  animation: read ? 'nxReadPulse 1.5s ease 0s 2' : 'none',
                  transition: 'color 0.3s',
                }}
                title={read && readAt ? `Read ${formatTime(readAt)}` : 'Sent'}
              >
                {read ? '✓✓' : '✓'}
              </span>
            )}
          </div>

        </div>
    </div>
  );
}
