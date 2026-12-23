'use client';

import React, { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Ban,
  Check,
  Flag,
  Heart,
  MessageCircle,
  MessageSquare,
  QrCode,
  Settings,
  UserMinus,
  UserPlus,
  X
} from 'lucide-react';
import { AdminBadge } from '@/components/AdminBadge';
import { AppShell } from '@/components/AppShell';
import { Avatar } from '@/components/Avatar';
import { ReportModal } from '@/components/ReportModal';
import { FILTER_CSS_MAP, getCountryFlag, getCountryName } from '@/lib/constants';

interface ProfileData {
  profile: {
    id: string;
    username: string;
    displayName: string;
    age: number;
    gender: string;
    country: string;
    city: string;
    nativeLanguage: string;
    learningLanguage: string;
    lookingFor: string;
    bio: string;
    interests: string[];
    avatarUrl: string | null;
    isOnline: boolean;
    role?: 'user' | 'admin';
  };
  isSelf: boolean;
  friendCount: number;
  relation: { friend: { status: 'none' | 'accepted' | 'incoming' | 'outgoing'; connectionId: string | null } } | null;
  posts: Array<{
    id: string;
    imageUrl: string;
    caption: string;
    location: string;
    filter: string;
    createdAt: number;
    likeCount: number;
    commentCount: number;
  }>;
}

function ProfileInner({ username, refreshMe }: { username: string; refreshMe: () => Promise<void> }) {
  const router = useRouter();
  const [data, setData] = useState<ProfileData | null>(null);
  const [error, setError] = useState('');
  const [reportOpen, setReportOpen] = useState(false);
  const [selectedPost, setSelectedPost] = useState<ProfileData['posts'][0] | null>(null);

  async function load() {
    setError('');
    const res = await fetch(`/api/users/${encodeURIComponent(username)}`, { cache: 'no-store' });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error ?? 'Profile unavailable.');
      return;
    }
    setData(json);
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [username]);

  async function sendFriend() {
    if (!data) return;
    await fetch('/api/connections/request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetUserId: data.profile.id, kind: 'friend' })
    });
    await load();
    await refreshMe();
  }

  async function respondFriend(action: 'accept' | 'decline' | 'cancel') {
    const cid = data?.relation?.friend.connectionId;
    if (!cid) return;
    await fetch(`/api/connections/${cid}/respond`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action })
    });
    await load();
    await refreshMe();
  }

  async function unfriend() {
    const cid = data?.relation?.friend.connectionId;
    if (!cid) return;
    await fetch(`/api/connections/${cid}`, { method: 'DELETE' });
    await load();
    await refreshMe();
  }

  async function openChat() {
    if (!data) return;
    const res = await fetch('/api/conversations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetUserId: data.profile.id })
    });
    const json = await res.json();
    if (res.ok && json.id) router.push(`/messages?c=${json.id}`);
  }

  async function blockUser() {
    if (!data || !confirm(`Block @${data.profile.username}? They will be removed from your friends and unable to message you.`)) return;
    await fetch('/api/blocks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetUserId: data.profile.id })
    });
    router.replace('/discover');
  }

  if (error) {
    return (
      <div className="glass-card" style={{ maxWidth: 520, margin: '40px auto', padding: 32, textAlign: 'center' }}>
        <div className="font-display" style={{ fontSize: '1.8rem', marginBottom: 8 }}>Unavailable</div>
        <p style={{ color: 'var(--ivory-muted)' }}>{error}</p>
        <Link href="/discover" className="btn-ivory btn-sm">Back to Discover</Link>
      </div>
    );
  }

  if (!data) {
    return <div className="glass-panel" style={{ padding: 40, textAlign: 'center', color: 'var(--ivory-muted)' }}>Loading profile…</div>;
  }

  const p = data.profile;
  const fRel = data.relation?.friend;

  return (
    <div style={{ maxWidth: 860, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Profile Hero Card */}
      <div className="glass-card" style={{ padding: '26px 26px 22px', display: 'flex', flexDirection: 'column', gap: 18, position: 'relative' }}>
        {data.isSelf && (
          <Link
            href="/settings"
            aria-label="Settings"
            title="Settings"
            className="btn-glass btn-sm"
            style={{ position: 'absolute', top: 18, right: 18, width: 36, height: 36, padding: 0 }}
          >
            <Settings size={17} />
          </Link>
        )}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20, alignItems: 'center' }}>
          <Avatar src={p.avatarUrl} name={p.displayName} size={96} online={p.isOnline} />
          <div style={{ flex: 1, minWidth: 220 }}>
            <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <h1 className="font-display" style={{ fontSize: '2.2rem', margin: 0, fontWeight: 600, lineHeight: 1.05 }}>
                {p.displayName}, {p.age}
              </h1>
              {p.role === 'admin' && <AdminBadge size="md" />}
            </div>
            <div style={{ fontSize: '0.88rem', color: 'var(--champagne)', marginTop: 4 }}>
              @{p.username} · {getCountryFlag(p.country)} {p.city ? `${p.city}, ` : ''}{getCountryName(p.country)}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
              <span className="chip">{p.nativeLanguage} → {p.learningLanguage}</span>
              <span className="chip" style={{ textTransform: 'capitalize' }}>{p.gender}</span>
              <span className="chip">{data.friendCount} Friends</span>
              <span className="chip">{data.posts.length} Posts</span>
            </div>
          </div>
        </div>

        {p.bio && (
          <p style={{ margin: 0, color: 'var(--ivory-muted)', lineHeight: 1.6, fontSize: '0.92rem' }}>{p.bio}</p>
        )}

        {p.interests.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {p.interests.map((tag) => (
              <span key={tag} className="chip">{tag}</span>
            ))}
          </div>
        )}

        {/* Action row */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, paddingTop: 6, borderTop: '1px solid var(--glass-border)' }}>
          {data.isSelf ? (
            <>
              <Link href="/settings" className="btn-ivory btn-sm"><Settings size={14} /><span>Edit Profile</span></Link>
              <Link href="/qr" className="btn-glass btn-sm"><QrCode size={14} /><span>My QR Code</span></Link>
            </>
          ) : (
            <>
              {fRel?.status === 'none' && (
                <button type="button" className="btn-ivory btn-sm" onClick={() => void sendFriend()}>
                  <UserPlus size={14} /><span>Add Friend</span>
                </button>
              )}
              {fRel?.status === 'outgoing' && (
                <button type="button" className="btn-glass btn-sm" onClick={() => void respondFriend('cancel')}>
                  <span>Request Sent (Cancel)</span>
                </button>
              )}
              {fRel?.status === 'incoming' && (
                <>
                  <button type="button" className="btn-ivory btn-sm" onClick={() => void respondFriend('accept')}>
                    <Check size={14} /><span>Accept Friend</span>
                  </button>
                  <button type="button" className="btn-glass btn-sm" onClick={() => void respondFriend('decline')}>
                    <X size={14} /><span>Decline</span>
                  </button>
                </>
              )}
              {fRel?.status === 'accepted' && (
                <button type="button" className="btn-glass btn-sm" onClick={() => void unfriend()}>
                  <UserMinus size={14} /><span>Friends (Remove)</span>
                </button>
              )}

              <button type="button" className="btn-glass btn-sm" onClick={() => void openChat()}>
                <MessageCircle size={14} /><span>Message</span>
              </button>
              <button type="button" className="btn-glass btn-sm" style={{ marginLeft: 'auto' }} onClick={() => setReportOpen(true)} title="Report">
                <Flag size={14} /><span>Report</span>
              </button>
              <button type="button" className="btn-danger btn-sm" onClick={() => void blockUser()} title="Block">
                <Ban size={14} /><span>Block</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Classic Square 3-Column Photo Grid */}
      <section className="glass-panel" style={{ padding: 18 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <h2 className="font-display" style={{ fontSize: '1.5rem', margin: 0, fontWeight: 600 }}>Photos</h2>
          {data.isSelf && <Link href="/feed" className="btn-glass btn-sm">Upload in Feed</Link>}
        </div>
        {data.posts.length === 0 ? (
          <div style={{ padding: 36, textAlign: 'center', color: 'var(--ivory-faint)', fontSize: '0.88rem' }}>
            No photos posted yet.
          </div>
        ) : (
          <div className="photo-grid">
            {data.posts.map((post) => (
              <div key={post.id} className="photo-tile" onClick={() => setSelectedPost(post)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={post.imageUrl}
                  alt={post.caption || 'Profile photo'}
                  style={{ filter: FILTER_CSS_MAP.get(post.filter) ?? 'none' }}
                />
                <div className="photo-tile-overlay">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><Heart size={15} /> {post.likeCount}</span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><MessageSquare size={15} /> {post.commentCount}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Post Lightbox */}
      {selectedPost && (
        <div className="modal-overlay" onClick={() => setSelectedPost(null)}>
          <div className="glass-modal" style={{ maxWidth: 520, width: '100%', overflow: 'hidden' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ aspectRatio: '1 / 1', background: '#160308' }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={selectedPost.imageUrl}
                alt={selectedPost.caption || 'Photo'}
                style={{ width: '100%', height: '100%', objectFit: 'cover', filter: FILTER_CSS_MAP.get(selectedPost.filter) ?? 'none' }}
              />
            </div>
            <div style={{ padding: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
              <div style={{ fontSize: '0.88rem', color: 'var(--ivory-muted)' }}>
                {selectedPost.caption || selectedPost.location || 'Shared moment'}
              </div>
              <button type="button" className="btn-glass btn-sm" onClick={() => setSelectedPost(null)}>Close</button>
            </div>
          </div>
        </div>
      )}

      <ReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        targetType="user"
        targetId={p.id}
        targetLabel={`@${p.username}`}
      />
    </div>
  );
}

export default function UserProfilePage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = use(params);
  return <AppShell>{({ refreshMe }) => <ProfileInner username={username} refreshMe={refreshMe} />}</AppShell>;
}
