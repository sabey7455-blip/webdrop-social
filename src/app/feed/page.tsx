'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Flag,
  Heart,
  ImagePlus,
  MapPin,
  MessageSquare,
  Send,
  Trash2,
  X
} from 'lucide-react';
import { AdminBadge } from '@/components/AdminBadge';
import { AppShell } from '@/components/AppShell';
import { Avatar } from '@/components/Avatar';
import { ReportModal } from '@/components/ReportModal';
import { FILTER_CSS_MAP, getCountryFlag, PHOTO_FILTERS } from '@/lib/constants';
import { compressImage } from '@/lib/imageCompress';

interface PostItem {
  id: string;
  imageUrl: string;
  caption: string;
  location: string;
  filter: string;
  createdAt: number;
  likeCount: number;
  commentCount: number;
  likedByMe: boolean;
  isOwner: boolean;
  author: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl: string | null;
    country: string;
    role?: 'user' | 'admin';
  };
}

interface CommentItem {
  id: string;
  body: string;
  createdAt: number;
  isOwner: boolean;
  author: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl: string | null;
    role?: 'user' | 'admin';
  };
}

function formatAgo(ms: number) {
  const diff = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

function FeedInner() {
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [composerOpen, setComposerOpen] = useState(false);

  // Composer state
  const fileRef = useRef<HTMLInputElement>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [caption, setCaption] = useState('');
  const [location, setLocation] = useState('');
  const [filter, setFilter] = useState<string>('original');
  const [posting, setPosting] = useState(false);
  const [postError, setPostError] = useState('');

  // Comments drawer per post
  const [openCommentsPostId, setOpenCommentsPostId] = useState<string | null>(null);
  const [commentsByPost, setCommentsByPost] = useState<Record<string, CommentItem[]>>({});
  const [commentDraft, setCommentDraft] = useState('');
  const [reportTarget, setReportTarget] = useState<{ id: string; label: string } | null>(null);
  const [burstPostId, setBurstPostId] = useState<string | null>(null);

  async function loadPosts() {
    try {
      const res = await fetch('/api/posts', { cache: 'no-store' });
      const data = await res.json();
      if (res.ok) setPosts(data.posts ?? []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadPosts();
  }, []);

  function onPickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 10 * 1024 * 1024) {
      setPostError('Image must be smaller than 10 MB.');
      return;
    }
    setPostError('');
    setUploadedFile(f);
    setPreviewUrl(URL.createObjectURL(f));
  }

  async function handlePublish(e: React.FormEvent) {
    e.preventDefault();
    if (!uploadedFile) {
      setPostError('Choose a photo first.');
      return;
    }
    setPosting(true);
    setPostError('');
    try {
      const compressed = await compressImage(uploadedFile, { maxDim: 1280, quality: 0.82 });
      const fd = new FormData();
      fd.append('scope', 'post');
      fd.append('file', compressed);
      const upRes = await fetch('/api/uploads', { method: 'POST', body: fd });
      const upData = await upRes.json();
      if (!upRes.ok) {
        setPostError(upData.error ?? 'Upload failed.');
        return;
      }

      const res = await fetch('/api/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mediaId: upData.mediaId, caption, location, filter })
      });
      const data = await res.json();
      if (!res.ok) {
        setPostError(data.error ?? 'Could not publish post.');
        return;
      }
      setPosts((prev) => [data.post, ...prev]);
      setUploadedFile(null);
      setPreviewUrl(null);
      setCaption('');
      setLocation('');
      setFilter('original');
      setComposerOpen(false);
    } catch {
      setPostError('Network error while publishing.');
    } finally {
      setPosting(false);
    }
  }

  async function toggleLike(postId: string, fromDoubleTap = false) {
    const current = posts.find((p) => p.id === postId);
    if (!current) return;

    if (fromDoubleTap) {
      setBurstPostId(postId);
      setTimeout(() => setBurstPostId((prev) => (prev === postId ? null : prev)), 700);
      if (current.likedByMe) return;
    }

    // Optimistic update for instant feel
    const nextLiked = !current.likedByMe;
    const nextCount = Math.max(0, current.likeCount + (nextLiked ? 1 : -1));
    setPosts((prev) =>
      prev.map((p) => (p.id === postId ? { ...p, likedByMe: nextLiked, likeCount: nextCount } : p))
    );

    try {
      const res = await fetch(`/api/posts/${postId}/like`, { method: 'POST' });
      if (!res.ok) throw new Error('like failed');
      const data = await res.json();
      setPosts((prev) =>
        prev.map((p) => (p.id === postId ? { ...p, likedByMe: data.liked, likeCount: data.likeCount } : p))
      );
    } catch {
      // Revert on failure
      setPosts((prev) =>
        prev.map((p) => (p.id === postId ? { ...p, likedByMe: current.likedByMe, likeCount: current.likeCount } : p))
      );
    }
  }

  async function deletePost(postId: string) {
    const res = await fetch(`/api/posts/${postId}`, { method: 'DELETE' });
    if (res.ok) setPosts((prev) => prev.filter((p) => p.id !== postId));
  }

  async function toggleComments(postId: string) {
    if (openCommentsPostId === postId) {
      setOpenCommentsPostId(null);
      return;
    }
    setOpenCommentsPostId(postId);
    const res = await fetch(`/api/posts/${postId}/comments`, { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      setCommentsByPost((prev) => ({ ...prev, [postId]: data.comments ?? [] }));
    }
  }

  async function submitComment(e: React.FormEvent, postId: string) {
    e.preventDefault();
    if (!commentDraft.trim()) return;
    const res = await fetch(`/api/posts/${postId}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ body: commentDraft })
    });
    if (!res.ok) return;
    const data = await res.json();
    setCommentsByPost((prev) => ({ ...prev, [postId]: [...(prev[postId] ?? []), data.comment] }));
    setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, commentCount: p.commentCount + 1 } : p)));
    setCommentDraft('');
  }

  async function deleteComment(postId: string, commentId: string) {
    const res = await fetch(`/api/posts/${postId}/comments/${commentId}`, { method: 'DELETE' });
    if (!res.ok) return;
    setCommentsByPost((prev) => ({
      ...prev,
      [postId]: (prev[postId] ?? []).filter((c) => c.id !== commentId)
    }));
    setPosts((prev) =>
      prev.map((p) => (p.id === postId ? { ...p, commentCount: Math.max(0, p.commentCount - 1) } : p))
    );
  }

  return (
    <div style={{ maxWidth: 640, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Header */}
      <div className="glass-panel" style={{ padding: '18px 22px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <div>
          <h1 className="font-display" style={{ fontSize: '2rem', margin: 0, fontWeight: 600, lineHeight: 1 }}>
            Photo Stories
          </h1>
          <p className="serif-subtitle" style={{ margin: '4px 0 0', fontSize: '0.98rem' }}>
            Classic square moments from around the world
          </p>
        </div>
        <button type="button" className="btn-ivory btn-sm" style={{ height: 40, padding: '0 18px' }} onClick={() => setComposerOpen((v) => !v)}>
          {composerOpen ? <X size={15} /> : <ImagePlus size={15} />}
          <span>{composerOpen ? 'Close' : 'New Post'}</span>
        </button>
      </div>

      {/* Composer */}
      {composerOpen && (
        <form onSubmit={handlePublish} className="glass-card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
          {postError && <div className="alert-error">{postError}</div>}
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden onChange={onPickFile} />

          {previewUrl ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ aspectRatio: '1 / 1', borderRadius: 16, overflow: 'hidden', border: '1px solid var(--glass-border)', position: 'relative' }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewUrl}
                  alt="Preview"
                  style={{ width: '100%', height: '100%', objectFit: 'cover', filter: FILTER_CSS_MAP.get(filter) ?? 'none' }}
                />
                <button
                  type="button"
                  onClick={() => { setPreviewUrl(null); setUploadedFile(null); }}
                  className="btn-glass btn-sm"
                  style={{ position: 'absolute', top: 10, right: 10, padding: '0 10px' }}
                  aria-label="Remove selected image"
                >
                  <X size={15} />
                </button>
              </div>
              <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 4 }}>
                {PHOTO_FILTERS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFilter(f.id)}
                    className={filter === f.id ? 'btn-ivory btn-sm' : 'btn-glass btn-sm'}
                    style={{ whiteSpace: 'nowrap' }}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="glass-panel"
              style={{
                padding: '44px 20px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 10,
                cursor: 'pointer',
                borderStyle: 'dashed'
              }}
            >
              <ImagePlus size={32} style={{ color: 'var(--champagne)' }} />
              <span style={{ fontWeight: 600 }}>Choose a square photo</span>
              <span style={{ fontSize: '0.78rem', color: 'var(--ivory-faint)' }}>JPEG, PNG, WebP or GIF · Max 5 MB</span>
            </button>
          )}

          <div className="pill-input-wrap">
            <span className="pill-icon"><MapPin size={15} /></span>
            <input
              type="text"
              className="pill-input has-left"
              placeholder="Location (e.g. Kyoto, Mumbai, Seoul)"
              value={location}
              maxLength={80}
              onChange={(e) => setLocation(e.target.value)}
            />
          </div>

          <textarea
            className="glass-textarea"
            placeholder="Write a caption for your story…"
            value={caption}
            maxLength={600}
            onChange={(e) => setCaption(e.target.value)}
          />

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="submit" className="btn-ivory" disabled={posting || !uploadedFile}>
              {posting ? 'Publishing…' : 'Share Photo'}
            </button>
          </div>
        </form>
      )}

      {/* Feed list */}
      {loading ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {[0, 1].map((i) => (
            <div key={i} className="glass-card" style={{ overflow: 'hidden', padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div className="skeleton" style={{ width: 40, height: 40, borderRadius: '9999px' }} />
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div className="skeleton" style={{ width: '40%', height: 13 }} />
                  <div className="skeleton" style={{ width: '26%', height: 10 }} />
                </div>
              </div>
              <div className="skeleton" style={{ aspectRatio: '1 / 1', width: '100%', borderRadius: 16 }} />
              <div className="skeleton" style={{ width: '65%', height: 13 }} />
            </div>
          ))}
        </div>
      ) : posts.length === 0 ? (
        <div className="glass-panel" style={{ padding: 40, textAlign: 'center', color: 'var(--ivory-muted)' }}>
          No stories from real members yet. Share the very first photo above!
        </div>
      ) : (
        posts.map((post) => (
          <article key={post.id} className="glass-card fade-in" style={{ overflow: 'hidden' }}>
            {/* Author header */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 16px' }}>
              <Link href={`/u/${post.author.username}`} style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
                <Avatar src={post.author.avatarUrl} name={post.author.displayName} size={40} />
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6, fontSize: '0.9rem', fontWeight: 600 }}>
                    <span>{post.author.displayName}</span>
                    <span style={{ fontWeight: 400 }}>{getCountryFlag(post.author.country)}</span>
                    {post.author.role === 'admin' && <AdminBadge />}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--ivory-faint)' }}>
                    @{post.author.username}
                    {post.location ? ` · ${post.location}` : ''}
                    {` · ${formatAgo(post.createdAt)}`}
                  </div>
                </div>
              </Link>
              <div style={{ display: 'flex', gap: 6 }}>
                {post.isOwner ? (
                  <button
                    type="button"
                    className="btn-glass btn-sm"
                    style={{ padding: '0 10px', color: 'var(--danger)' }}
                    title="Delete post"
                    onClick={() => void deletePost(post.id)}
                  >
                    <Trash2 size={14} />
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn-glass btn-sm"
                    style={{ padding: '0 10px' }}
                    title="Report post"
                    onClick={() => setReportTarget({ id: post.id, label: `@${post.author.username}'s post` })}
                  >
                    <Flag size={14} />
                  </button>
                )}
              </div>
            </div>

            {/* Square classic photo */}
            <div style={{ aspectRatio: '1 / 1', background: '#160308', overflow: 'hidden', position: 'relative' }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={post.imageUrl}
                alt={post.caption || `Photo by ${post.author.displayName}`}
                onDoubleClick={() => void toggleLike(post.id, true)}
                loading="lazy"
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  display: 'block',
                  filter: FILTER_CSS_MAP.get(post.filter) ?? 'none',
                  cursor: 'pointer'
                }}
              />
              {burstPostId === post.id && (
                <Heart size={84} fill="#ff8fa3" className="heart-burst" />
              )}
            </div>

            {/* Actions & caption */}
            <div style={{ padding: '14px 16px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <button
                  type="button"
                  onClick={() => void toggleLike(post.id)}
                  className="btn-glass btn-sm"
                  style={{
                    color: post.likedByMe ? '#ff8fa3' : 'var(--ivory)',
                    borderColor: post.likedByMe ? 'rgba(255,143,163,0.45)' : 'var(--glass-border)'
                  }}
                >
                  <Heart
                    key={post.likedByMe ? 'liked' : 'unliked'}
                    size={15}
                    fill={post.likedByMe ? '#ff8fa3' : 'none'}
                    className={post.likedByMe ? 'heart-pop' : ''}
                  />
                  <span>{post.likeCount}</span>
                </button>
                <button type="button" onClick={() => void toggleComments(post.id)} className="btn-glass btn-sm">
                  <MessageSquare size={15} />
                  <span>{post.commentCount}</span>
                </button>
              </div>

              {post.caption && (
                <p style={{ margin: 0, fontSize: '0.9rem', lineHeight: 1.5 }}>
                  <Link href={`/u/${post.author.username}`} style={{ fontWeight: 600, marginRight: 6, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <span>@{post.author.username}</span>
                    {post.author.role === 'admin' && <AdminBadge />}
                  </Link>
                  <span style={{ color: 'var(--ivory-muted)' }}>{post.caption}</span>
                </p>
              )}

              {openCommentsPostId === post.id && (
                <div style={{ borderTop: '1px solid var(--glass-border)', paddingTop: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {(commentsByPost[post.id] ?? []).length === 0 ? (
                    <div style={{ fontSize: '0.8rem', color: 'var(--ivory-faint)' }}>No comments yet. Say something nice!</div>
                  ) : (
                    (commentsByPost[post.id] ?? []).map((c) => (
                      <div key={c.id} style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, fontSize: '0.84rem' }}>
                        <div>
                          <Link href={`/u/${c.author.username}`} style={{ fontWeight: 600, marginRight: 6, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                            <span>@{c.author.username}</span>
                            {c.author.role === 'admin' && <AdminBadge />}
                          </Link>
                          <span style={{ color: 'var(--ivory-muted)' }}>{c.body}</span>
                        </div>
                        {c.isOwner && (
                          <button
                            type="button"
                            onClick={() => void deleteComment(post.id, c.id)}
                            style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer', padding: 2 }}
                            title="Delete comment"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    ))
                  )}
                  <form onSubmit={(e) => void submitComment(e, post.id)} style={{ display: 'flex', gap: 8 }}>
                    <input
                      type="text"
                      className="pill-input"
                      style={{ height: 38 }}
                      placeholder="Add a comment…"
                      value={commentDraft}
                      maxLength={400}
                      onChange={(e) => setCommentDraft(e.target.value)}
                    />
                    <button type="submit" className="btn-ivory btn-sm" style={{ height: 38, padding: '0 14px' }}>
                      <Send size={14} />
                    </button>
                  </form>
                </div>
              )}
            </div>
          </article>
        ))
      )}

      <ReportModal
        open={Boolean(reportTarget)}
        onClose={() => setReportTarget(null)}
        targetType="post"
        targetId={reportTarget?.id ?? ''}
        targetLabel={reportTarget?.label ?? ''}
      />
    </div>
  );
}

export default function FeedPage() {
  return <AppShell>{() => <FeedInner />}</AppShell>;
}
