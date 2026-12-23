'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  ImagePlus,
  Lock,
  Send,
  Smile,
  Trash2,
  X
} from 'lucide-react';
import { AdminBadge } from '@/components/AdminBadge';
import { AppShell } from '@/components/AppShell';
import { Avatar } from '@/components/Avatar';
import { getCountryFlag, QUICK_EMOJIS } from '@/lib/constants';
import { compressImage } from '@/lib/imageCompress';

interface ConversationItem {
  id: string;
  lastMessageAt: number;
  unreadCount: number;
  preview: string;
  lastSenderIsMe: boolean;
  otherUser: {
    id: string;
    username: string;
    displayName: string;
    country: string;
    avatarUrl: string | null;
    isOnline: boolean;
    role?: 'user' | 'admin';
  };
}

interface ChatMessage {
  id: string;
  senderId: string;
  isMe: boolean;
  text: string;
  imageUrl: string | null;
  createdAt: number;
  readAt: number | null;
}

function formatTime(ms: number) {
  return new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function MessagesInner({ refreshMe }: { refreshMe: () => Promise<void> }) {
  const searchParams = useSearchParams();
  const initialConvId = searchParams.get('c');

  const [convs, setConvs] = useState<ConversationItem[]>([]);
  const [activeId, setActiveId] = useState<string | null>(initialConvId);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState('');
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [chatFile, setChatFile] = useState<File | null>(null);
  const [chatPreview, setChatPreview] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [liveConnected, setLiveConnected] = useState(false);
  const [error, setError] = useState('');
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const activeConv = convs.find((c) => c.id === activeId) ?? null;

  async function loadConversations() {
    const res = await fetch('/api/conversations', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      setConvs(data.conversations ?? []);
    }
  }

  async function loadMessages(convId: string) {
    const res = await fetch(`/api/conversations/${convId}/messages`, { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      setMessages(data.messages ?? []);
      setError('');
    }
  }

  useEffect(() => {
    void loadConversations();
  }, []);

  useEffect(() => {
    if (initialConvId) setActiveId(initialConvId);
  }, [initialConvId]);

  useEffect(() => {
    if (!activeId) {
      setLiveConnected(false);
      return;
    }
    void loadMessages(activeId).then(() => void refreshMe());

    // Instant real-time updates via Server-Sent Events (SSE)
    const es = new EventSource(`/api/conversations/${activeId}/stream`);
    es.onopen = () => setLiveConnected(true);
    es.onerror = () => setLiveConnected(false);
    es.onmessage = (ev) => {
      try {
        const data = JSON.parse(ev.data);
        if (data.type === 'message:new' && data.message) {
          setMessages((prev) => {
            if (prev.some((m) => m.id === data.message.id)) return prev;
            return [...prev, data.message];
          });
          void loadConversations();
        } else if (data.type === 'message:delete' && data.messageId) {
          setMessages((prev) => prev.filter((m) => m.id !== data.messageId));
          void loadConversations();
        }
      } catch {
        // Ignore malformed ping frames
      }
    };

    // Light background sync for conversation list / fallback if SSE drops
    const fallback = setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadConversations();
      }
    }, 20_000);

    return () => {
      es.close();
      setLiveConnected(false);
      clearInterval(fallback);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, activeId]);

  function onPickChatImage(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 10 * 1024 * 1024) {
      setError('Chat image must be smaller than 10 MB.');
      return;
    }
    setChatFile(f);
    setChatPreview(URL.createObjectURL(f));
  }

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    const draftText = text.trim();
    const draftFile = chatFile;
    const draftPreview = chatPreview;
    if (!activeId || (!draftText && !draftFile)) return;

    setSending(true);
    setError('');

    // Optimistic message bubble for instant Instagram-like response
    const tempId = `temp-${Date.now()}`;
    const optimisticMsg: ChatMessage = {
      id: tempId,
      senderId: 'me',
      isMe: true,
      text: draftText,
      imageUrl: draftPreview,
      createdAt: Date.now(),
      readAt: null
    };
    setMessages((prev) => [...prev, optimisticMsg]);
    setText('');
    setChatFile(null);
    setChatPreview(null);
    setEmojiOpen(false);

    try {
      let mediaId: string | null = null;
      if (draftFile) {
        const compressed = await compressImage(draftFile, { maxDim: 1280, quality: 0.82 });
        const fd = new FormData();
        fd.append('scope', 'chat');
        fd.append('conversationId', activeId);
        fd.append('file', compressed);
        const upRes = await fetch('/api/uploads', { method: 'POST', body: fd });
        const upData = await upRes.json();
        if (!upRes.ok) {
          setMessages((prev) => prev.filter((m) => m.id !== tempId));
          setError(upData.error ?? 'Could not upload image.');
          return;
        }
        mediaId = upData.mediaId;
      }

      const res = await fetch(`/api/conversations/${activeId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: draftText, mediaId })
      });
      const data = await res.json();
      if (!res.ok) {
        setMessages((prev) => prev.filter((m) => m.id !== tempId));
        setError(data.error ?? 'Message failed.');
        return;
      }
      setMessages((prev) => {
        const alreadyHasReal = prev.some((m) => m.id === data.message.id);
        if (alreadyHasReal) return prev.filter((m) => m.id !== tempId);
        return prev.map((m) => (m.id === tempId ? data.message : m));
      });
      void loadConversations();
    } catch {
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      setError('Network error sending message.');
    } finally {
      setSending(false);
    }
  }

  async function deleteMessage(msgId: string) {
    const res = await fetch(`/api/messages/${msgId}`, { method: 'DELETE' });
    if (res.ok) {
      setMessages((prev) => prev.filter((m) => m.id !== msgId));
      void loadConversations();
    }
  }

  async function deleteConversation(convId: string) {
    if (!confirm('Delete this entire conversation and its photos?')) return;
    const res = await fetch(`/api/conversations/${convId}`, { method: 'DELETE' });
    if (res.ok) {
      setActiveId(null);
      setMessages([]);
      await loadConversations();
      await refreshMe();
    }
  }

  return (
    <div className={`chat-shell${activeId ? ' thread-open' : ''}`}>
      {/* Left Conversation List */}
      <aside className="chat-list-pane glass-card" style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <div style={{ padding: '16px 18px', borderBottom: '1px solid var(--glass-border)' }}>
          <h1 className="font-display" style={{ fontSize: '1.75rem', margin: 0, fontWeight: 600 }}>Messages</h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 4, fontSize: '0.73rem', color: 'var(--success)' }}>
            <Lock size={12} />
            <span>AES-256-GCM encrypted</span>
          </div>
        </div>

        <div className="chat-scroll" style={{ flex: 1, padding: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
          {convs.length === 0 ? (
            <div style={{ padding: '32px 16px', textAlign: 'center', color: 'var(--ivory-faint)', fontSize: '0.84rem' }}>
              No chats yet. Start one from{' '}
              <Link href="/discover" style={{ color: 'var(--champagne)', textDecoration: 'underline' }}>Discover</Link>.
            </div>
          ) : (
            convs.map((c) => {
              const selected = c.id === activeId;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setActiveId(c.id)}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 11,
                    padding: '10px 12px',
                    borderRadius: 16,
                    textAlign: 'left',
                    cursor: 'pointer',
                    border: selected ? '1px solid rgba(246,226,205,0.34)' : '1px solid transparent',
                    background: selected ? 'rgba(246,226,205,0.14)' : 'transparent'
                  }}
                >
                  <Avatar src={c.otherUser.avatarUrl} name={c.otherUser.displayName} size={42} online={c.otherUser.isOnline} />
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, minWidth: 0, fontWeight: 600, fontSize: '0.88rem' }}>
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {c.otherUser.displayName} {getCountryFlag(c.otherUser.country)}
                        </span>
                        {c.otherUser.role === 'admin' && <AdminBadge />}
                      </span>
                      {c.unreadCount > 0 && <span className="nav-badge">{c.unreadCount}</span>}
                    </div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--ivory-faint)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginTop: 2 }}>
                      {c.lastSenderIsMe ? 'You: ' : ''}{c.preview}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Active Chat Thread */}
      <section className="chat-thread-pane glass-card" style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        {!activeConv ? (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, padding: 24, color: 'var(--ivory-faint)' }}>
            <Lock size={28} style={{ color: 'var(--champagne)' }} />
            <div className="font-display" style={{ fontSize: '1.5rem', color: 'var(--ivory)' }}>Select a conversation</div>
            <div style={{ fontSize: '0.84rem', textAlign: 'center', maxWidth: 320 }}>
              Every message is encrypted at rest with a unique per-conversation AES-256-GCM key.
            </div>
          </div>
        ) : (
          <>
            {/* Header */}
            <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--glass-border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                <button
                  type="button"
                  className="btn-glass btn-sm"
                  style={{ padding: '0 9px' }}
                  onClick={() => setActiveId(null)}
                  aria-label="Back to conversations"
                >
                  <ArrowLeft size={15} />
                </button>
                <Link href={`/u/${activeConv.otherUser.username}`} style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                  <Avatar src={activeConv.otherUser.avatarUrl} name={activeConv.otherUser.displayName} size={38} online={activeConv.otherUser.isOnline} />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, fontSize: '0.92rem' }}>
                      <span>{activeConv.otherUser.displayName}</span>
                      {activeConv.otherUser.role === 'admin' && <AdminBadge />}
                    </div>
                    <div style={{ fontSize: '0.73rem', color: 'var(--ivory-faint)' }}>@{activeConv.otherUser.username}</div>
                  </div>
                </Link>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="chip chip-secure">
                  <Lock size={11} /> {liveConnected ? 'Live · Encrypted' : 'Encrypted'}
                </span>
                <button
                  type="button"
                  className="btn-glass btn-sm"
                  style={{ padding: '0 10px', color: 'var(--danger)' }}
                  title="Delete conversation"
                  onClick={() => void deleteConversation(activeConv.id)}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>

            {/* Messages area */}
            <div className="chat-scroll" style={{ flex: 1, padding: '16px 16px 10px', display: 'flex', flexDirection: 'column', gap: 10 }}>
              {messages.map((m) => (
                <div
                  key={m.id}
                  className="fade-in"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: m.isMe ? 'flex-end' : 'flex-start',
                    gap: 3,
                    opacity: m.id.startsWith('temp-') ? 0.68 : 1,
                    transition: 'opacity 180ms ease'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, maxWidth: '78%' }}>
                    {m.isMe && !m.id.startsWith('temp-') && (
                      <button
                        type="button"
                        onClick={() => void deleteMessage(m.id)}
                        title="Delete message"
                        style={{ background: 'none', border: 'none', color: 'var(--ivory-faint)', cursor: 'pointer', padding: 4 }}
                      >
                        <Trash2 size={12} />
                      </button>
                    )}
                    <div className={m.isMe ? 'msg-bubble-me' : 'msg-bubble-them'} style={{ padding: m.imageUrl ? '6px' : '10px 14px', wordBreak: 'break-word' }}>
                      {m.imageUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={m.imageUrl}
                          alt="Chat photo"
                          onClick={() => setLightboxUrl(m.imageUrl)}
                          style={{
                            maxWidth: 240,
                            maxHeight: 240,
                            width: '100%',
                            borderRadius: 12,
                            display: 'block',
                            cursor: 'zoom-in',
                            marginBottom: m.text ? 6 : 0
                          }}
                        />
                      )}
                      {m.text && <div style={{ fontSize: '0.9rem', lineHeight: 1.45, padding: m.imageUrl ? '2px 8px 4px' : 0 }}>{m.text}</div>}
                    </div>
                  </div>
                  <span style={{ fontSize: '0.68rem', color: 'var(--ivory-faint)', padding: '0 6px' }}>
                    {formatTime(m.createdAt)}
                  </span>
                </div>
              ))}
              <div ref={bottomRef} />
            </div>

            {/* Composer */}
            <div style={{ padding: '10px 14px 14px', borderTop: '1px solid var(--glass-border)', position: 'relative' }}>
              {error && <div className="alert-error" style={{ marginBottom: 8 }}>{error}</div>}

              {chatPreview && (
                <div style={{ marginBottom: 8, position: 'relative', display: 'inline-block' }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={chatPreview} alt="Upload preview" style={{ width: 72, height: 72, objectFit: 'cover', borderRadius: 12, border: '1px solid var(--glass-border)' }} />
                  <button
                    type="button"
                    onClick={() => { setChatFile(null); setChatPreview(null); }}
                    className="btn-danger"
                    style={{ position: 'absolute', top: -6, right: -6, width: 22, height: 22, padding: 0 }}
                  >
                    <X size={12} />
                  </button>
                </div>
              )}

              {emojiOpen && (
                <div
                  className="glass-modal"
                  style={{
                    position: 'absolute',
                    bottom: 70,
                    left: 14,
                    padding: 10,
                    display: 'grid',
                    gridTemplateColumns: 'repeat(8, 1fr)',
                    gap: 4,
                    zIndex: 20
                  }}
                >
                  {QUICK_EMOJIS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => setText((prev) => prev + em)}
                      style={{
                        background: 'none',
                        border: 'none',
                        fontSize: '1.25rem',
                        cursor: 'pointer',
                        padding: 4,
                        borderRadius: 8
                      }}
                    >
                      {em}
                    </button>
                  ))}
                </div>
              )}

              <form onSubmit={(e) => void sendMessage(e)} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden onChange={onPickChatImage} />
                <button type="button" className="btn-glass" style={{ width: 42, height: 42, padding: 0 }} onClick={() => setEmojiOpen((v) => !v)} title="Emojis">
                  <Smile size={18} />
                </button>
                <button type="button" className="btn-glass" style={{ width: 42, height: 42, padding: 0 }} onClick={() => fileRef.current?.click()} title="Send photo">
                  <ImagePlus size={18} />
                </button>
                <input
                  type="text"
                  className="pill-input"
                  style={{ height: 42 }}
                  placeholder="Write an encrypted message…"
                  value={text}
                  maxLength={2000}
                  onChange={(e) => setText(e.target.value)}
                />
                <button type="submit" className="btn-ivory" style={{ height: 42, padding: '0 16px' }} disabled={sending || (!text.trim() && !chatFile)}>
                  <Send size={16} />
                </button>
              </form>
            </div>
          </>
        )}
      </section>

      {/* Lightbox */}
      {lightboxUrl && (
        <div className="modal-overlay" onClick={() => setLightboxUrl(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={lightboxUrl}
            alt="Full size chat image"
            style={{ maxWidth: '92vw', maxHeight: '88vh', borderRadius: 16, boxShadow: '0 24px 60px rgba(0,0,0,0.8)' }}
          />
        </div>
      )}
    </div>
  );
}

export default function MessagesPage() {
  return (
    <AppShell>
      {({ refreshMe }) => (
        <Suspense fallback={<div className="glass-panel" style={{ padding: 36, textAlign: 'center' }}>Loading messages…</div>}>
          <MessagesInner refreshMe={refreshMe} />
        </Suspense>
      )}
    </AppShell>
  );
}
