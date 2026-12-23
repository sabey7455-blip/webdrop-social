'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { MessageCircle, RotateCcw, Search, SlidersHorizontal, UserPlus } from 'lucide-react';
import { AdminBadge } from '@/components/AdminBadge';
import { AppShell } from '@/components/AppShell';
import { Avatar } from '@/components/Avatar';
import { COUNTRIES, GENDERS, getCountryFlag, getCountryName, LANGUAGES, LOOKING_FOR_OPTIONS } from '@/lib/constants';

interface ProfileCard {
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
}

function DiscoverInner() {
  const router = useRouter();
  const [users, setUsers] = useState<ProfileCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [country, setCountry] = useState('');
  const [gender, setGender] = useState('');
  const [language, setLanguage] = useState('');
  const [lookingFor, setLookingFor] = useState('');
  const [minAge, setMinAge] = useState('13');
  const [maxAge, setMaxAge] = useState('100');
  const [sentIds, setSentIds] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState('');

  async function fetchUsers() {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (q.trim()) sp.set('q', q.trim());
      if (country) sp.set('country', country);
      if (gender) sp.set('gender', gender);
      if (language) sp.set('language', language);
      if (lookingFor) sp.set('lookingFor', lookingFor);
      if (minAge) sp.set('minAge', minAge);
      if (maxAge) sp.set('maxAge', maxAge);

      const res = await fetch(`/api/users?${sp.toString()}`, { cache: 'no-store' });
      const data = await res.json();
      if (res.ok) setUsers(data.users ?? []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void fetchUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function resetFilters() {
    setQ('');
    setCountry('');
    setGender('');
    setLanguage('');
    setLookingFor('');
    setMinAge('13');
    setMaxAge('100');
    setTimeout(() => void fetchUsers(), 0);
  }

  async function addFriend(targetUserId: string) {
    const res = await fetch('/api/connections/request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetUserId, kind: 'friend' })
    });
    const data = await res.json();
    if (res.ok) {
      setSentIds((prev) => new Set(prev).add(targetUserId));
      setToast('Friend request sent!');
    } else {
      setToast(data.error ?? 'Could not send request.');
    }
    setTimeout(() => setToast(''), 2600);
  }

  async function startChat(targetUserId: string) {
    const res = await fetch('/api/conversations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetUserId })
    });
    const data = await res.json();
    if (res.ok && data.id) router.push(`/messages?c=${data.id}`);
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="glass-card" style={{ padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h1 className="font-display" style={{ fontSize: '2.1rem', margin: 0, fontWeight: 600, lineHeight: 1 }}>
              Discover People
            </h1>
            <p className="serif-subtitle" style={{ margin: '4px 0 0', fontSize: '1rem' }}>
              International friends &amp; language exchange · Ages 13+
            </p>
          </div>
          {toast && <div className="alert-success" style={{ padding: '6px 12px' }}>{toast}</div>}
        </div>

        {/* Search & Filters */}
        <form
          onSubmit={(e) => { e.preventDefault(); void fetchUsers(); }}
          style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
        >
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto auto', gap: 10 }}>
            <div className="pill-input-wrap">
              <span className="pill-icon"><Search size={16} /></span>
              <input
                type="text"
                className="pill-input has-left"
                placeholder="Search name, @username, city, or bio…"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
            <button type="submit" className="btn-ivory" style={{ height: 46, padding: '0 22px' }}>
              <SlidersHorizontal size={15} />
              <span>Filter</span>
            </button>
            <button type="button" className="btn-glass" style={{ height: 46, padding: '0 14px' }} onClick={resetFilters} title="Reset filters">
              <RotateCcw size={15} />
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 10 }}>
            <select className="pill-select" value={country} onChange={(e) => setCountry(e.target.value)} aria-label="Country">
              <option value="">All countries</option>
              {COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>{c.flag} {c.name}</option>
              ))}
            </select>

            <select className="pill-select" value={gender} onChange={(e) => setGender(e.target.value)} aria-label="Gender">
              <option value="">Any gender</option>
              {GENDERS.map((g) => (
                <option key={g.value} value={g.value}>{g.label}</option>
              ))}
            </select>

            <select className="pill-select" value={language} onChange={(e) => setLanguage(e.target.value)} aria-label="Language">
              <option value="">Any language</option>
              {LANGUAGES.map((l) => (
                <option key={l} value={l}>{l}</option>
              ))}
            </select>

            <select className="pill-select" value={lookingFor} onChange={(e) => setLookingFor(e.target.value)} aria-label="Intent">
              <option value="">Any interest</option>
              {LOOKING_FOR_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <input
                type="number"
                min={13}
                max={100}
                className="pill-input"
                style={{ padding: '0 12px', textAlign: 'center' }}
                value={minAge}
                onChange={(e) => setMinAge(e.target.value)}
                aria-label="Minimum age"
                title="Min age"
              />
              <span style={{ color: 'var(--ivory-faint)', fontSize: '0.8rem' }}>–</span>
              <input
                type="number"
                min={13}
                max={100}
                className="pill-input"
                style={{ padding: '0 12px', textAlign: 'center' }}
                value={maxAge}
                onChange={(e) => setMaxAge(e.target.value)}
                aria-label="Maximum age"
                title="Max age"
              />
            </div>
          </div>
        </form>
      </div>

      {loading ? (
        <div className="discover-grid">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="glass-panel" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div className="skeleton" style={{ width: 52, height: 52, borderRadius: '9999px' }} />
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div className="skeleton" style={{ width: '65%', height: 14 }} />
                  <div className="skeleton" style={{ width: '42%', height: 11 }} />
                </div>
              </div>
              <div className="skeleton" style={{ width: '80%', height: 22, borderRadius: 999 }} />
              <div className="skeleton" style={{ width: '100%', height: 36 }} />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <div className="skeleton" style={{ height: 34, borderRadius: 999 }} />
                <div className="skeleton" style={{ height: 34, borderRadius: 999 }} />
              </div>
            </div>
          ))}
        </div>
      ) : users.length === 0 ? (
        <div className="glass-panel" style={{ padding: 40, textAlign: 'center', color: 'var(--ivory-muted)' }}>
          No real members matched those filters yet. Try widening the age range or clearing filters to see everyone who has joined Webdrop.
        </div>
      ) : (
        <div className="discover-grid">
          {users.map((u) => (
            <article key={u.id} className="glass-panel fade-in" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <Link href={`/u/${u.username}`} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <Avatar src={u.avatarUrl} name={u.displayName} size={52} online={u.isOnline} />
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                    <span style={{ fontWeight: 600, fontSize: '0.96rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {u.displayName}, {u.age}
                    </span>
                    {u.role === 'admin' && <AdminBadge />}
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--ivory-faint)' }}>
                    @{u.username}
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--champagne)', marginTop: 2 }}>
                    {getCountryFlag(u.country)} {u.city ? `${u.city}, ` : ''}{getCountryName(u.country)}
                  </div>
                </div>
              </Link>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                <span className="chip">{u.nativeLanguage} → {u.learningLanguage}</span>
                <span className="chip" style={{ textTransform: 'capitalize' }}>{u.gender}</span>
              </div>

              {u.bio && (
                <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--ivory-muted)', lineHeight: 1.48, flex: 1 }}>
                  {u.bio}
                </p>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 'auto' }}>
                <button
                  type="button"
                  className="btn-ivory btn-sm"
                  disabled={sentIds.has(u.id)}
                  onClick={() => void addFriend(u.id)}
                >
                  <UserPlus size={14} />
                  <span>{sentIds.has(u.id) ? 'Sent' : 'Add Friend'}</span>
                </button>
                <button type="button" className="btn-glass btn-sm" onClick={() => void startChat(u.id)}>
                  <MessageCircle size={14} />
                  <span>Message</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export default function DiscoverPage() {
  return <AppShell>{() => <DiscoverInner />}</AppShell>;
}
