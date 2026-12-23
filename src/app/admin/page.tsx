'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Ban,
  CheckCircle2,
  Clock,
  FileWarning,
  Heart,
  Image as ImageIcon,
  MessageSquare,
  RefreshCw,
  ScrollText,
  Search,
  Shield,
  ShieldAlert,
  Trash2,
  Users,
  X,
  XCircle
} from 'lucide-react';
import { AdminBadge } from '@/components/AdminBadge';
import { AppShell, ClientUser } from '@/components/AppShell';
import { Avatar } from '@/components/Avatar';
import { FILTER_CSS_MAP, getCountryFlag } from '@/lib/constants';

interface OverviewStats {
  totalUsers: number;
  activeUsers: number;
  suspendedUsers: number;
  bannedUsers: number;
  totalPosts: number;
  openReports: number;
}

interface AuditEntry {
  id: string;
  action: string;
  targetType: string;
  targetId: string;
  reason: string | null;
  createdAt: number | string;
  adminUsername: string;
}

interface AdminUser {
  id: string;
  username: string;
  displayName: string;
  email: string;
  age: number;
  gender: string;
  country: string;
  role: 'user' | 'admin';
  status: 'active' | 'suspended' | 'banned';
  suspendedUntil: number | string | null;
  banReason: string | null;
  postCount: number;
  createdAt: number | string;
}

interface AdminReport {
  id: string;
  targetType: string;
  targetId: string;
  reason: string;
  details: string | null;
  status: 'open' | 'resolved' | 'dismissed';
  adminNote: string | null;
  createdAt: number | string;
  reporter: {
    id: string;
    username: string;
    displayName: string;
  };
}

interface AdminPost {
  id: string;
  imageUrl: string;
  caption: string;
  location: string;
  filter: string;
  createdAt: number | string;
  likeCount: number;
  commentCount: number;
  author: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl: string | null;
    role?: 'user' | 'admin';
  };
}

type TabKey = 'reports' | 'users' | 'posts' | 'audit';
type ReportFilter = 'open' | 'resolved' | 'dismissed' | 'all';

function formatDate(val: number | string | null | undefined) {
  if (!val) return '—';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function formatShortDate(val: number | string | null | undefined) {
  if (!val) return '—';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
}

function StatusChip({ status }: { status: string }) {
  if (status === 'active' || status === 'resolved') {
    return (
      <span className="chip chip-secure" style={{ textTransform: 'capitalize' }}>
        {status}
      </span>
    );
  }
  if (status === 'suspended' || status === 'open') {
    return (
      <span
        className="chip"
        style={{
          textTransform: 'capitalize',
          background: 'rgba(241, 198, 140, 0.16)',
          borderColor: 'rgba(241, 198, 140, 0.42)',
          color: '#fae0b8'
        }}
      >
        {status}
      </span>
    );
  }
  if (status === 'banned') {
    return (
      <span
        className="chip"
        style={{
          textTransform: 'capitalize',
          background: 'var(--danger-bg)',
          borderColor: 'rgba(242, 132, 143, 0.48)',
          color: '#ffdce0'
        }}
      >
        {status}
      </span>
    );
  }
  return (
    <span className="chip" style={{ textTransform: 'capitalize', opacity: 0.8 }}>
      {status}
    </span>
  );
}

function AdminInner({ currentUser }: { currentUser: ClientUser }) {
  const [tab, setTab] = useState<TabKey>('reports');
  const [stats, setStats] = useState<OverviewStats | null>(null);
  const [auditLog, setAuditLog] = useState<AuditEntry[]>([]);
  const [reports, setReports] = useState<AdminReport[]>([]);
  const [reportFilter, setReportFilter] = useState<ReportFilter>('open');
  const [reportNotes, setReportNotes] = useState<Record<string, string>>({});
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [userQuery, setUserQuery] = useState('');
  const [posts, setPosts] = useState<AdminPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  // Moderation action modal state (suspend / ban)
  const [modModal, setModModal] = useState<{
    user: AdminUser;
    action: 'suspend' | 'ban';
  } | null>(null);
  const [suspendDays, setSuspendDays] = useState<1 | 7 | 30>(7);
  const [modReason, setModReason] = useState('');

  const flash = (kind: 'success' | 'error', text: string) => {
    setFeedback({ kind, text });
    setTimeout(() => setFeedback((cur) => (cur?.text === text ? null : cur)), 3600);
  };

  const loadOverview = useCallback(async () => {
    const res = await fetch('/api/admin/overview', { cache: 'no-store' });
    const data = await res.json();
    if (res.ok) {
      setStats(data.stats ?? null);
      setAuditLog(data.auditLog ?? []);
    }
  }, []);

  const loadReports = useCallback(async (status: ReportFilter) => {
    const sp = new URLSearchParams();
    if (status && status !== 'all') sp.set('status', status);
    else sp.set('status', 'all');
    const res = await fetch(`/api/admin/reports?${sp.toString()}`, { cache: 'no-store' });
    const data = await res.json();
    if (res.ok) {
      const list: AdminReport[] = data.reports ?? [];
      setReports(list);
      setReportNotes((prev) => {
        const next = { ...prev };
        for (const r of list) {
          if (next[r.id] === undefined) next[r.id] = r.adminNote ?? '';
        }
        return next;
      });
    }
  }, []);

  const loadUsers = useCallback(async (q: string) => {
    const sp = new URLSearchParams();
    if (q.trim()) sp.set('q', q.trim());
    const res = await fetch(`/api/admin/users?${sp.toString()}`, { cache: 'no-store' });
    const data = await res.json();
    if (res.ok) setUsers(data.users ?? []);
  }, []);

  const loadPosts = useCallback(async () => {
    const res = await fetch('/api/admin/posts', { cache: 'no-store' });
    const data = await res.json();
    if (res.ok) setPosts(data.posts ?? []);
  }, []);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    try {
      await Promise.all([
        loadOverview(),
        loadReports(reportFilter),
        loadUsers(userQuery),
        loadPosts()
      ]);
    } catch {
      flash('error', 'Failed to refresh admin data.');
    } finally {
      setLoading(false);
    }
  }, [loadOverview, loadReports, loadUsers, loadPosts, reportFilter, userQuery]);

  useEffect(() => {
    if (currentUser.role !== 'admin') return;
    void refreshAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser.role]);

  useEffect(() => {
    if (currentUser.role !== 'admin') return;
    void loadReports(reportFilter);
  }, [currentUser.role, reportFilter, loadReports]);

  if (currentUser.role !== 'admin') {
    return (
      <div className="glass-card" style={{ maxWidth: 520, margin: '64px auto', padding: '40px 32px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
        <div
          style={{
            width: 58,
            height: 58,
            borderRadius: '9999px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'var(--danger-bg)',
            border: '1px solid rgba(242, 132, 143, 0.45)',
            color: 'var(--danger)'
          }}
        >
          <ShieldAlert size={28} />
        </div>
        <h1 className="font-display" style={{ fontSize: '2rem', margin: 0, fontWeight: 600 }}>
          Access Denied
        </h1>
        <p style={{ margin: 0, color: 'var(--ivory-muted)', fontSize: '0.92rem', lineHeight: 1.55 }}>
          This control panel is restricted to Webdrop administrators. If you believe this is a mistake, contact a site admin.
        </p>
        <Link href="/feed" className="btn-ivory btn-sm" style={{ marginTop: 6 }}>
          Return to Feed
        </Link>
      </div>
    );
  }

  async function updateReport(reportId: string, status: 'resolved' | 'dismissed' | 'open') {
    setBusyId(reportId);
    try {
      const res = await fetch(`/api/admin/reports/${reportId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, adminNote: reportNotes[reportId] ?? '' })
      });
      const data = await res.json();
      if (!res.ok) {
        flash('error', data.error ?? 'Could not update report.');
        return;
      }
      flash('success', `Report marked ${status}.`);
      await Promise.all([loadReports(reportFilter), loadOverview()]);
    } catch {
      flash('error', 'Network error updating report.');
    } finally {
      setBusyId(null);
    }
  }

  async function submitModAction(e: React.FormEvent) {
    e.preventDefault();
    if (!modModal) return;
    setBusyId(modModal.user.id);
    try {
      const body =
        modModal.action === 'suspend'
          ? { action: 'suspend', days: suspendDays, reason: modReason.trim() }
          : { action: 'ban', reason: modReason.trim() };
      const res = await fetch(`/api/admin/users/${modModal.user.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      const data = await res.json();
      if (!res.ok) {
        flash('error', data.error ?? 'Action failed.');
        return;
      }
      flash(
        'success',
        modModal.action === 'suspend'
          ? `Suspended @${modModal.user.username} for ${suspendDays} day${suspendDays === 1 ? '' : 's'}.`
          : `Banned @${modModal.user.username}.`
      );
      setModModal(null);
      setModReason('');
      await Promise.all([loadUsers(userQuery), loadOverview()]);
    } catch {
      flash('error', 'Network error executing moderation action.');
    } finally {
      setBusyId(null);
    }
  }

  async function reactivateUser(u: AdminUser) {
    setBusyId(u.id);
    try {
      const res = await fetch(`/api/admin/users/${u.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'activate' })
      });
      const data = await res.json();
      if (!res.ok) {
        flash('error', data.error ?? 'Could not reactivate account.');
        return;
      }
      flash('success', `Reactivated @${u.username}.`);
      await Promise.all([loadUsers(userQuery), loadOverview()]);
    } catch {
      flash('error', 'Network error reactivating account.');
    } finally {
      setBusyId(null);
    }
  }

  async function deleteUser(u: AdminUser) {
    if (!confirm(`Permanently delete @${u.username} and all their posts, messages, and data? This cannot be undone.`)) return;
    setBusyId(u.id);
    try {
      const res = await fetch(`/api/admin/users/${u.id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        flash('error', data.error ?? 'Could not delete user.');
        return;
      }
      flash('success', `Deleted @${u.username}.`);
      await Promise.all([loadUsers(userQuery), loadPosts(), loadOverview()]);
    } catch {
      flash('error', 'Network error deleting user.');
    } finally {
      setBusyId(null);
    }
  }

  async function deletePost(post: AdminPost) {
    if (!confirm(`Delete this post by @${post.author.username}? This cannot be undone.`)) return;
    setBusyId(post.id);
    try {
      const res = await fetch(`/api/admin/posts/${post.id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        flash('error', data.error ?? 'Could not delete post.');
        return;
      }
      flash('success', 'Post removed.');
      setPosts((prev) => prev.filter((p) => p.id !== post.id));
      await loadOverview();
    } catch {
      flash('error', 'Network error deleting post.');
    } finally {
      setBusyId(null);
    }
  }

  const statCards = [
    { label: 'Total Users', value: stats?.totalUsers ?? '—', sub: 'Registered accounts', accent: 'var(--ivory-strong)', icon: Users },
    { label: 'Active', value: stats?.activeUsers ?? '—', sub: 'In good standing', accent: 'var(--success)', icon: CheckCircle2 },
    {
      label: 'Suspended / Banned',
      value: stats ? stats.suspendedUsers + stats.bannedUsers : '—',
      sub: stats ? `${stats.suspendedUsers} susp · ${stats.bannedUsers} banned` : 'Moderation actions',
      accent: 'var(--danger)',
      icon: Ban
    },
    { label: 'Posts', value: stats?.totalPosts ?? '—', sub: 'Published stories', accent: 'var(--champagne)', icon: ImageIcon },
    { label: 'Open Reports', value: stats?.openReports ?? '—', sub: 'Awaiting review', accent: 'var(--warning)', icon: FileWarning }
  ];

  const tabs: Array<{ key: TabKey; label: string; icon: React.ComponentType<{ size?: number }>; badge?: number }> = [
    { key: 'reports', label: 'Reports / Reviews', icon: FileWarning, badge: stats?.openReports ?? 0 },
    { key: 'users', label: 'Users', icon: Users },
    { key: 'posts', label: 'Posts', icon: ImageIcon },
    { key: 'audit', label: 'Audit Log', icon: ScrollText }
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Header */}
      <div className="glass-card" style={{ padding: '20px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <Shield size={22} style={{ color: '#f3cf95' }} />
            <h1 className="font-display" style={{ fontSize: '2.1rem', margin: 0, fontWeight: 600, lineHeight: 1 }}>
              Admin Control Panel
            </h1>
            <AdminBadge size="md" />
          </div>
          <p className="serif-subtitle" style={{ margin: '5px 0 0', fontSize: '0.98rem' }}>
            Community safety, moderation reviews, member management &amp; audit trail
          </p>
        </div>
        <button type="button" className="btn-glass btn-sm" onClick={() => void refreshAll()} disabled={loading}>
          <RefreshCw size={14} />
          <span>{loading ? 'Refreshing…' : 'Refresh'}</span>
        </button>
      </div>

      {feedback && (
        <div className={feedback.kind === 'success' ? 'alert-success fade-in' : 'alert-error fade-in'}>
          {feedback.text}
        </div>
      )}

      {/* Stats Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 12 }}>
        {statCards.map((s) => {
          const Icon = s.icon;
          return (
            <div key={s.label} className="glass-panel" style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: 'var(--ivory-faint)', fontSize: '0.74rem', textTransform: 'uppercase', letterSpacing: '0.07em' }}>
                <span>{s.label}</span>
                <Icon size={15} />
              </div>
              <div className="font-display" style={{ fontSize: '2.1rem', fontWeight: 600, lineHeight: 1.05, color: s.accent }}>
                {s.value}
              </div>
              <div style={{ fontSize: '0.74rem', color: 'var(--ivory-faint)' }}>{s.sub}</div>
            </div>
          );
        })}
      </div>

      {/* Navigation Tabs */}
      <div className="glass-panel" style={{ padding: '10px 14px', display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              className={active ? 'btn-ivory btn-sm' : 'btn-glass btn-sm'}
              onClick={() => setTab(t.key)}
            >
              <Icon size={14} />
              <span>{t.label}</span>
              {typeof t.badge === 'number' && t.badge > 0 && (
                <span
                  style={{
                    minWidth: 18,
                    height: 18,
                    padding: '0 5px',
                    borderRadius: 9999,
                    background: active ? '#320912' : 'var(--warning)',
                    color: active ? '#fce6c2' : '#2a080f',
                    fontSize: '0.66rem',
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  {t.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB: REPORTS / REVIEWS */}
      {tab === 'reports' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            {(['open', 'resolved', 'dismissed', 'all'] as const).map((status) => (
              <button
                key={status}
                type="button"
                className={reportFilter === status ? 'btn-ivory btn-sm' : 'btn-glass btn-sm'}
                style={{ textTransform: 'capitalize' }}
                onClick={() => setReportFilter(status)}
              >
                {status}
              </button>
            ))}
          </div>

          {loading && reports.length === 0 ? (
            <div className="glass-panel" style={{ padding: 36, textAlign: 'center', color: 'var(--ivory-muted)' }}>
              Loading reports…
            </div>
          ) : reports.length === 0 ? (
            <div className="glass-panel" style={{ padding: 40, textAlign: 'center', color: 'var(--ivory-muted)' }}>
              No {reportFilter === 'all' ? '' : `${reportFilter} `}reports right now.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {reports.map((r) => (
                <article key={r.id} className="glass-card fade-in" style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 7 }}>
                      <StatusChip status={r.status} />
                      <span className="chip" style={{ textTransform: 'uppercase', letterSpacing: '0.06em', fontSize: '0.68rem' }}>
                        {r.targetType}
                      </span>
                      <span className="chip" style={{ color: 'var(--champagne)', textTransform: 'capitalize' }}>
                        {r.reason.replace(/_/g, ' ')}
                      </span>
                    </div>
                    <span style={{ fontSize: '0.75rem', color: 'var(--ivory-faint)' }}>
                      {formatDate(r.createdAt)}
                    </span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10, fontSize: '0.85rem' }}>
                    <div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--ivory-faint)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Reported by</div>
                      <Link href={`/u/${r.reporter.username}`} style={{ color: 'var(--champagne)', fontWeight: 600 }}>
                        {r.reporter.displayName} (@{r.reporter.username})
                      </Link>
                    </div>
                    <div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--ivory-faint)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Target ID</div>
                      <code style={{ fontSize: '0.78rem', color: 'var(--ivory-muted)', wordBreak: 'break-all' }}>{r.targetId}</code>
                    </div>
                  </div>

                  {r.details && (
                    <div className="glass-panel" style={{ padding: '10px 14px', fontSize: '0.86rem', color: 'var(--ivory-muted)', lineHeight: 1.5 }}>
                      {r.details}
                    </div>
                  )}

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <textarea
                      className="glass-textarea"
                      style={{ minHeight: 58, fontSize: '0.85rem' }}
                      placeholder="Add an internal admin review note…"
                      value={reportNotes[r.id] ?? ''}
                      maxLength={500}
                      onChange={(e) => setReportNotes((prev) => ({ ...prev, [r.id]: e.target.value }))}
                    />
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'flex-end' }}>
                      {r.status !== 'resolved' && (
                        <button
                          type="button"
                          className="btn-ivory btn-sm"
                          disabled={busyId === r.id}
                          onClick={() => void updateReport(r.id, 'resolved')}
                        >
                          <CheckCircle2 size={14} />
                          <span>Mark Resolved</span>
                        </button>
                      )}
                      {r.status !== 'dismissed' && (
                        <button
                          type="button"
                          className="btn-glass btn-sm"
                          disabled={busyId === r.id}
                          onClick={() => void updateReport(r.id, 'dismissed')}
                        >
                          <XCircle size={14} />
                          <span>Dismiss</span>
                        </button>
                      )}
                      {r.status !== 'open' && (
                        <button
                          type="button"
                          className="btn-glass btn-sm"
                          disabled={busyId === r.id}
                          onClick={() => void updateReport(r.id, 'open')}
                        >
                          <RefreshCw size={13} />
                          <span>Reopen</span>
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB: USERS */}
      {tab === 'users' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void loadUsers(userQuery);
            }}
            style={{ display: 'flex', gap: 10 }}
          >
            <div className="pill-input-wrap" style={{ flex: 1 }}>
              <span className="pill-icon"><Search size={16} /></span>
              <input
                type="text"
                className="pill-input has-left"
                placeholder="Search real members by name, @username, or email…"
                value={userQuery}
                onChange={(e) => setUserQuery(e.target.value)}
              />
            </div>
            <button type="submit" className="btn-ivory" style={{ padding: '0 22px' }}>
              Search
            </button>
          </form>

          {users.length === 0 ? (
            <div className="glass-panel" style={{ padding: 40, textAlign: 'center', color: 'var(--ivory-muted)' }}>
              No users matched your search.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {users.map((u) => {
                const isSelf = u.id === currentUser.id;
                return (
                  <div
                    key={u.id}
                    className="glass-panel fade-in"
                    style={{
                      padding: '14px 18px',
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12
                    }}
                  >
                    <div style={{ minWidth: 230, flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 7 }}>
                        <Link href={`/u/${u.username}`} style={{ fontWeight: 600, fontSize: '0.96rem' }}>
                          {u.displayName}
                        </Link>
                        {u.role === 'admin' && <AdminBadge />}
                        <StatusChip status={u.status} />
                        {isSelf && <span className="chip" style={{ fontSize: '0.68rem' }}>You</span>}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--ivory-faint)', marginTop: 3 }}>
                        @{u.username} · {u.email} · {getCountryFlag(u.country)} {u.country} · {u.age} · <span style={{ textTransform: 'capitalize' }}>{u.gender}</span> · {u.postCount} posts · Joined {formatShortDate(u.createdAt)}
                      </div>
                      {u.status === 'suspended' && u.suspendedUntil && (
                        <div style={{ fontSize: '0.76rem', color: '#fae0b8', marginTop: 4 }}>
                          Suspended until {formatDate(u.suspendedUntil)}
                          {u.banReason ? ` — ${u.banReason}` : ''}
                        </div>
                      )}
                      {u.status === 'banned' && u.banReason && (
                        <div style={{ fontSize: '0.76rem', color: '#ffdce0', marginTop: 4 }}>
                          Ban reason: {u.banReason}
                        </div>
                      )}
                    </div>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
                      {u.status !== 'active' && (
                        <button
                          type="button"
                          className="btn-ivory btn-sm"
                          disabled={isSelf || busyId === u.id}
                          onClick={() => void reactivateUser(u)}
                        >
                          <CheckCircle2 size={13} />
                          <span>{u.status === 'banned' ? 'Unban' : 'Reactivate'}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn-glass btn-sm"
                        disabled={isSelf || busyId === u.id}
                        title={isSelf ? 'Cannot suspend yourself' : 'Suspend user'}
                        onClick={() => {
                          setSuspendDays(7);
                          setModReason('');
                          setModModal({ user: u, action: 'suspend' });
                        }}
                      >
                        <Clock size={13} />
                        <span>Suspend</span>
                      </button>
                      <button
                        type="button"
                        className="btn-danger btn-sm"
                        disabled={isSelf || busyId === u.id}
                        title={isSelf ? 'Cannot ban yourself' : 'Ban user'}
                        onClick={() => {
                          setModReason('');
                          setModModal({ user: u, action: 'ban' });
                        }}
                      >
                        <Ban size={13} />
                        <span>Ban</span>
                      </button>
                      <button
                        type="button"
                        className="btn-glass btn-sm"
                        style={{ color: isSelf ? 'var(--ivory-faint)' : 'var(--danger)', padding: '0 10px' }}
                        disabled={isSelf || busyId === u.id}
                        title={isSelf ? 'Cannot delete yourself' : 'Delete user permanently'}
                        aria-label={`Delete @${u.username}`}
                        onClick={() => void deleteUser(u)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB: POSTS */}
      {tab === 'posts' && (
        posts.length === 0 ? (
          <div className="glass-panel" style={{ padding: 40, textAlign: 'center', color: 'var(--ivory-muted)' }}>
            No posts have been published yet.
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 14 }}>
            {posts.map((p) => (
              <article key={p.id} className="glass-card fade-in" style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                <div style={{ padding: '10px 12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <Link href={`/u/${p.author.username}`} style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                    <Avatar src={p.author.avatarUrl} name={p.author.displayName} size={30} />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: '0.82rem', fontWeight: 600 }}>
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.author.displayName}</span>
                        {p.author.role === 'admin' && <AdminBadge />}
                      </div>
                      <div style={{ fontSize: '0.7rem', color: 'var(--ivory-faint)' }}>@{p.author.username}</div>
                    </div>
                  </Link>
                  <button
                    type="button"
                    className="btn-danger btn-sm"
                    style={{ height: 30, padding: '0 10px' }}
                    disabled={busyId === p.id}
                    onClick={() => void deletePost(p)}
                    title="Delete post"
                  >
                    <Trash2 size={13} />
                    <span>Delete</span>
                  </button>
                </div>
                <div style={{ aspectRatio: '1 / 1', background: '#160308' }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={p.imageUrl}
                    alt={p.caption || `Post by ${p.author.username}`}
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                      display: 'block',
                      filter: FILTER_CSS_MAP.get(p.filter) ?? 'none'
                    }}
                  />
                </div>
                <div style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.74rem', color: 'var(--ivory-faint)' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Heart size={12} /> {p.likeCount}</span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><MessageSquare size={12} /> {p.commentCount}</span>
                    </span>
                    <span>{formatShortDate(p.createdAt)}</span>
                  </div>
                  {p.location && <div style={{ fontSize: '0.73rem', color: 'var(--champagne)' }}>{p.location}</div>}
                  {p.caption && (
                    <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--ivory-muted)', lineHeight: 1.45 }}>
                      {p.caption}
                    </p>
                  )}
                </div>
              </article>
            ))}
          </div>
        )
      )}

      {/* TAB: AUDIT LOG */}
      {tab === 'audit' && (
        auditLog.length === 0 ? (
          <div className="glass-panel" style={{ padding: 40, textAlign: 'center', color: 'var(--ivory-muted)' }}>
            No moderation events recorded yet.
          </div>
        ) : (
          <div className="glass-card" style={{ padding: '10px 16px', display: 'flex', flexDirection: 'column' }}>
            {auditLog.map((entry, idx) => (
              <div
                key={entry.id}
                style={{
                  padding: '12px 4px',
                  borderBottom: idx === auditLog.length - 1 ? 'none' : '1px solid var(--glass-border)',
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 220, flex: 1 }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 7 }}>
                    <span className="chip" style={{ color: '#fce6c2', borderColor: 'rgba(242,206,152,0.42)', fontWeight: 600 }}>
                      {entry.action}
                    </span>
                    <span style={{ fontSize: '0.8rem', color: 'var(--ivory-muted)' }}>
                      {entry.targetType}: <code style={{ fontSize: '0.75rem' }}>{entry.targetId}</code>
                    </span>
                  </div>
                  {entry.reason && (
                    <div style={{ fontSize: '0.8rem', color: 'var(--ivory-faint)' }}>{entry.reason}</div>
                  )}
                </div>
                <div style={{ textAlign: 'right', fontSize: '0.75rem', color: 'var(--ivory-faint)' }}>
                  <div>by <span style={{ color: 'var(--champagne)' }}>@{entry.adminUsername}</span></div>
                  <div>{formatDate(entry.createdAt)}</div>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {/* Suspend / Ban Modal */}
      {modModal && (
        <div className="modal-overlay" onClick={() => setModModal(null)}>
          <form
            className="glass-modal"
            style={{ width: '100%', maxWidth: 420, padding: 24, display: 'flex', flexDirection: 'column', gap: 14 }}
            onClick={(e) => e.stopPropagation()}
            onSubmit={submitModAction}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <h2 className="font-display" style={{ fontSize: '1.6rem', margin: 0, fontWeight: 600 }}>
                {modModal.action === 'suspend' ? 'Suspend User' : 'Ban User'}
              </h2>
              <button type="button" className="btn-glass btn-sm" style={{ padding: '0 9px' }} onClick={() => setModModal(null)} aria-label="Close">
                <X size={15} />
              </button>
            </div>
            <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--ivory-muted)' }}>
              Target: <strong style={{ color: 'var(--ivory-strong)' }}>{modModal.user.displayName}</strong> (@{modModal.user.username})
            </p>

            {modModal.action === 'suspend' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <span style={{ fontSize: '0.76rem', color: 'var(--ivory-faint)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  Suspension Duration
                </span>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                  {([1, 7, 30] as const).map((d) => (
                    <button
                      key={d}
                      type="button"
                      className={suspendDays === d ? 'btn-ivory btn-sm' : 'btn-glass btn-sm'}
                      onClick={() => setSuspendDays(d)}
                    >
                      {d} day{d === 1 ? '' : 's'}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <textarea
              className="glass-textarea"
              placeholder={modModal.action === 'suspend' ? 'Reason for suspension…' : 'Reason for permanent ban…'}
              value={modReason}
              maxLength={400}
              onChange={(e) => setModReason(e.target.value)}
            />

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn-glass" onClick={() => setModModal(null)}>Cancel</button>
              <button type="submit" className={modModal.action === 'ban' ? 'btn-danger' : 'btn-ivory'} disabled={busyId === modModal.user.id}>
                {busyId === modModal.user.id
                  ? 'Applying…'
                  : modModal.action === 'suspend'
                    ? `Suspend ${suspendDays}d`
                    : 'Confirm Ban'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default function AdminPage() {
  return <AppShell>{({ user }) => <AdminInner currentUser={user} />}</AppShell>;
}
