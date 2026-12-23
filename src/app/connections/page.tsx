'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Check, MessageCircle, ShieldOff, Trash2, X } from 'lucide-react';
import { AdminBadge } from '@/components/AdminBadge';
import { AppShell } from '@/components/AppShell';
import { Avatar } from '@/components/Avatar';
import { getCountryFlag, getCountryName } from '@/lib/constants';

interface Person {
  id: string;
  username: string;
  displayName: string;
  age: number;
  country: string;
  city: string;
  avatarUrl: string | null;
  isOnline: boolean;
  role?: 'user' | 'admin';
}

interface ConnectionItem {
  connectionId: string;
  kind: 'friend';
  status: 'pending' | 'accepted';
  user: Person;
}

function ConnectionsInner({ refreshMe }: { refreshMe: () => Promise<void> }) {
  const router = useRouter();
  const [tab, setTab] = useState<'friends' | 'incoming' | 'sent' | 'blocked'>('friends');
  const [friends, setFriends] = useState<ConnectionItem[]>([]);
  const [incoming, setIncoming] = useState<ConnectionItem[]>([]);
  const [sent, setSent] = useState<ConnectionItem[]>([]);
  const [blocked, setBlocked] = useState<Person[]>([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const res = await fetch('/api/connections', { cache: 'no-store' });
      const data = await res.json();
      if (res.ok) {
        setFriends(data.friends ?? []);
        setIncoming(data.incoming ?? []);
        setSent(data.sent ?? []);
        setBlocked(data.blocked ?? []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function respond(connectionId: string, action: 'accept' | 'decline' | 'cancel') {
    const res = await fetch(`/api/connections/${connectionId}/respond`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action })
    });
    if (res.ok) {
      await load();
      await refreshMe();
    }
  }

  async function removeFriend(connectionId: string) {
    const res = await fetch(`/api/connections/${connectionId}`, { method: 'DELETE' });
    if (res.ok) {
      await load();
      await refreshMe();
    }
  }

  async function unblock(targetUserId: string) {
    const res = await fetch(`/api/blocks/${targetUserId}`, { method: 'DELETE' });
    if (res.ok) await load();
  }

  async function openChat(targetUserId: string) {
    const res = await fetch('/api/conversations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetUserId })
    });
    const data = await res.json();
    if (res.ok && data.id) router.push(`/messages?c=${data.id}`);
  }

  const tabs = [
    { key: 'friends' as const, label: `Friends (${friends.length})` },
    { key: 'incoming' as const, label: `Requests (${incoming.length})` },
    { key: 'sent' as const, label: `Sent (${sent.length})` },
    { key: 'blocked' as const, label: `Blocked (${blocked.length})` }
  ];

  return (
    <div style={{ maxWidth: 760, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="glass-panel" style={{ padding: '18px 22px' }}>
        <h1 className="font-display" style={{ fontSize: '2.1rem', margin: 0, fontWeight: 600 }}>Friends</h1>
        <p className="serif-subtitle" style={{ margin: '4px 0 14px', fontSize: '0.98rem' }}>
          Mutual connections — both people accept before joining your list
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              className={tab === t.key ? 'btn-ivory btn-sm' : 'btn-glass btn-sm'}
              onClick={() => setTab(t.key)}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="glass-panel" style={{ padding: 36, textAlign: 'center', color: 'var(--ivory-muted)' }}>Loading…</div>
      ) : tab === 'friends' ? (
        friends.length === 0 ? (
          <div className="glass-panel" style={{ padding: 36, textAlign: 'center', color: 'var(--ivory-muted)' }}>
            No friends yet. <Link href="/discover" style={{ color: 'var(--champagne)', textDecoration: 'underline' }}>Discover people</Link> worldwide!
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 10 }}>
            {friends.map((item) => (
              <div key={item.connectionId} className="glass-panel" style={{ padding: '14px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                <Link href={`/u/${item.user.username}`} style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                  <Avatar src={item.user.avatarUrl} name={item.user.displayName} size={46} online={item.user.isOnline} />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6, fontWeight: 600 }}>
                      <span>{item.user.displayName}, {item.user.age}</span>
                      {item.user.role === 'admin' && <AdminBadge />}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--ivory-faint)' }}>
                      @{item.user.username} · {getCountryFlag(item.user.country)} {getCountryName(item.user.country)}
                    </div>
                  </div>
                </Link>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" className="btn-ivory btn-sm" onClick={() => void openChat(item.user.id)}>
                    <MessageCircle size={14} /><span>Chat</span>
                  </button>
                  <button type="button" className="btn-glass btn-sm" title="Remove friend" onClick={() => void removeFriend(item.connectionId)}>
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : tab === 'incoming' ? (
        incoming.length === 0 ? (
          <div className="glass-panel" style={{ padding: 36, textAlign: 'center', color: 'var(--ivory-muted)' }}>
            No pending friend requests right now.
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 10 }}>
            {incoming.map((item) => (
              <div key={item.connectionId} className="glass-panel" style={{ padding: '14px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                <Link href={`/u/${item.user.username}`} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <Avatar src={item.user.avatarUrl} name={item.user.displayName} size={46} />
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6, fontWeight: 600 }}>
                      <span>{item.user.displayName}</span>
                      {item.user.role === 'admin' && <AdminBadge />}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--ivory-faint)' }}>
                      @{item.user.username} · {getCountryFlag(item.user.country)} wants to be friends
                    </div>
                  </div>
                </Link>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" className="btn-ivory btn-sm" onClick={() => void respond(item.connectionId, 'accept')}>
                    <Check size={14} /><span>Accept</span>
                  </button>
                  <button type="button" className="btn-glass btn-sm" onClick={() => void respond(item.connectionId, 'decline')}>
                    <X size={14} /><span>Decline</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : tab === 'sent' ? (
        sent.length === 0 ? (
          <div className="glass-panel" style={{ padding: 36, textAlign: 'center', color: 'var(--ivory-muted)' }}>
            No outgoing requests.
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 10 }}>
            {sent.map((item) => (
              <div key={item.connectionId} className="glass-panel" style={{ padding: '14px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                <Link href={`/u/${item.user.username}`} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <Avatar src={item.user.avatarUrl} name={item.user.displayName} size={44} />
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6, fontWeight: 600 }}>
                      <span>{item.user.displayName}</span>
                      {item.user.role === 'admin' && <AdminBadge />}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--ivory-faint)' }}>Waiting for acceptance</div>
                  </div>
                </Link>
                <button type="button" className="btn-glass btn-sm" onClick={() => void respond(item.connectionId, 'cancel')}>
                  Cancel
                </button>
              </div>
            ))}
          </div>
        )
      ) : blocked.length === 0 ? (
        <div className="glass-panel" style={{ padding: 36, textAlign: 'center', color: 'var(--ivory-muted)' }}>
          No blocked accounts.
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 10 }}>
          {blocked.map((p) => (
            <div key={p.id} className="glass-panel" style={{ padding: '14px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <Avatar src={p.avatarUrl} name={p.displayName} size={42} />
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6, fontWeight: 600 }}>
                    <span>{p.displayName}</span>
                    {p.role === 'admin' && <AdminBadge />}
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--ivory-faint)' }}>@{p.username}</div>
                </div>
              </div>
              <button type="button" className="btn-glass btn-sm" onClick={() => void unblock(p.id)}>
                <ShieldOff size={14} /><span>Unblock</span>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ConnectionsPage() {
  return <AppShell>{({ refreshMe }) => <ConnectionsInner refreshMe={refreshMe} />}</AppShell>;
}
