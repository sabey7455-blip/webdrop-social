'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Camera, KeyRound, Lock, ShieldAlert, Trash2 } from 'lucide-react';
import { AppShell, ClientUser } from '@/components/AppShell';
import { Avatar } from '@/components/Avatar';
import { COUNTRIES, GENDERS, INTEREST_SUGGESTIONS, LANGUAGES, LOOKING_FOR_OPTIONS } from '@/lib/constants';
import { compressImage } from '@/lib/imageCompress';

interface SessionRow {
  id: string;
  userAgent: string;
  rememberMe: boolean;
  expiresAt: number;
  createdAt: number;
  isCurrent: boolean;
}

interface ReportRow {
  id: string;
  targetType: string;
  reason: string;
  status: string;
  createdAt: number;
}

function SettingsInner({ user, refreshMe }: { user: ClientUser; refreshMe: () => Promise<void> }) {
  const router = useRouter();
  const avatarInputRef = useRef<HTMLInputElement>(null);

  const [displayName, setDisplayName] = useState(user.displayName);
  const [username, setUsername] = useState(user.username);
  const [age, setAge] = useState(String(user.age));
  const [gender, setGender] = useState(user.gender);
  const [country, setCountry] = useState(user.country);
  const [city, setCity] = useState(user.city);
  const [nativeLanguage, setNativeLanguage] = useState(user.nativeLanguage);
  const [learningLanguage, setLearningLanguage] = useState(user.learningLanguage);
  const [lookingFor, setLookingFor] = useState(user.lookingFor);
  const [bio, setBio] = useState(user.bio);
  const [interests, setInterests] = useState<string[]>(user.interests);
  const [profileMsg, setProfileMsg] = useState('');
  const [profileErr, setProfileErr] = useState('');
  const [saving, setSaving] = useState(false);

  // Security state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [secMsg, setSecMsg] = useState('');
  const [secErr, setSecErr] = useState('');
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [reports, setReports] = useState<ReportRow[]>([]);

  // Delete account state
  const [delPassword, setDelPassword] = useState('');
  const [delConfirm, setDelConfirm] = useState('');
  const [delErr, setDelErr] = useState('');

  async function loadSecurityData() {
    const [sRes, rRes] = await Promise.all([
      fetch('/api/sessions', { cache: 'no-store' }),
      fetch('/api/reports', { cache: 'no-store' })
    ]);
    if (sRes.ok) setSessions((await sRes.json()).sessions ?? []);
    if (rRes.ok) setReports((await rRes.json()).reports ?? []);
  }

  useEffect(() => {
    void loadSecurityData();
  }, []);

  function toggleInterest(tag: string) {
    setInterests((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : prev.length < 8 ? [...prev, tag] : prev
    );
  }

  async function uploadAvatar(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setProfileErr('');
    const compressed = await compressImage(f, { maxDim: 512, quality: 0.85 });
    const fd = new FormData();
    fd.append('scope', 'avatar');
    fd.append('file', compressed);
    const up = await fetch('/api/uploads', { method: 'POST', body: fd });
    const upData = await up.json();
    if (!up.ok) {
      setProfileErr(upData.error ?? 'Avatar upload failed.');
      return;
    }
    const save = await fetch('/api/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ avatarMediaId: upData.mediaId })
    });
    if (save.ok) {
      setProfileMsg('Profile photo updated!');
      await refreshMe();
    }
  }

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setProfileMsg('');
    setProfileErr('');
    try {
      const res = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          displayName,
          username,
          age: Number(age),
          gender,
          country,
          city,
          nativeLanguage,
          learningLanguage,
          lookingFor,
          bio,
          interests
        })
      });
      const data = await res.json();
      if (!res.ok) setProfileErr(data.error ?? 'Could not save profile.');
      else {
        setProfileMsg('Profile saved.');
        await refreshMe();
      }
    } finally {
      setSaving(false);
    }
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    setSecMsg('');
    setSecErr('');
    const res = await fetch('/api/profile/password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPassword, newPassword, confirmPassword })
    });
    const data = await res.json();
    if (!res.ok) {
      setSecErr(data.error ?? 'Could not update password.');
    } else {
      setSecMsg(`Password updated. Signed out of ${data.revokedOtherSessions ?? 0} other session(s).`);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      await loadSecurityData();
    }
  }

  async function revokeOthers() {
    const res = await fetch('/api/sessions', { method: 'DELETE' });
    if (res.ok) {
      setSecMsg('All other active sessions were revoked.');
      await loadSecurityData();
    }
  }

  async function deleteAccount(e: React.FormEvent) {
    e.preventDefault();
    setDelErr('');
    const res = await fetch('/api/account', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: delPassword, confirmPhrase: delConfirm })
    });
    const data = await res.json();
    if (!res.ok) {
      setDelErr(data.error ?? 'Account deletion failed.');
      return;
    }
    router.replace('/login');
  }

  return (
    <div style={{ maxWidth: 760, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Edit Profile */}
      <form onSubmit={(e) => void saveProfile(e)} className="glass-card" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <h1 className="font-display" style={{ fontSize: '2rem', margin: 0, fontWeight: 600 }}>Profile &amp; Settings</h1>

        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <Avatar src={user.avatarUrl} name={user.displayName} size={72} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <input ref={avatarInputRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden onChange={(e) => void uploadAvatar(e)} />
            <button type="button" className="btn-glass btn-sm" onClick={() => avatarInputRef.current?.click()}>
              <Camera size={14} /><span>Change Profile Photo</span>
            </button>
            <span style={{ fontSize: '0.73rem', color: 'var(--ivory-faint)' }}>JPEG, PNG, WebP or GIF · Max 5 MB</span>
          </div>
        </div>

        {profileErr && <div className="alert-error">{profileErr}</div>}
        {profileMsg && <div className="alert-success">{profileMsg}</div>}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
          <input className="pill-input" placeholder="Display Name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} required />
          <input className="pill-input" placeholder="Username" value={username} onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))} required />
          <input type="number" min={13} max={100} className="pill-input" placeholder="Age (13+)" value={age} onChange={(e) => setAge(e.target.value)} required />
          <select className="pill-select" value={gender} onChange={(e) => setGender(e.target.value)}>
            {GENDERS.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
          </select>
          <select className="pill-select" value={country} onChange={(e) => setCountry(e.target.value)}>
            {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.flag} {c.name}</option>)}
          </select>
          <input className="pill-input" placeholder="City" value={city} maxLength={60} onChange={(e) => setCity(e.target.value)} />
          <select className="pill-select" value={nativeLanguage} onChange={(e) => setNativeLanguage(e.target.value)}>
            {LANGUAGES.map((l) => <option key={l} value={l}>Speaks: {l}</option>)}
          </select>
          <select className="pill-select" value={learningLanguage} onChange={(e) => setLearningLanguage(e.target.value)}>
            {LANGUAGES.map((l) => <option key={l} value={l}>Learning: {l}</option>)}
          </select>
          <select className="pill-select" value={lookingFor} onChange={(e) => setLookingFor(e.target.value)}>
            {LOOKING_FOR_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>

        <textarea className="glass-textarea" placeholder="Tell people a bit about yourself…" value={bio} maxLength={320} onChange={(e) => setBio(e.target.value)} />

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {INTEREST_SUGGESTIONS.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => toggleInterest(tag)}
              className={interests.includes(tag) ? 'btn-ivory btn-sm' : 'btn-glass btn-sm'}
            >
              {tag}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button type="submit" className="btn-ivory" disabled={saving}>{saving ? 'Saving…' : 'Save Changes'}</button>
        </div>
      </form>

      {/* Security & Encryption */}
      <div className="glass-card" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <KeyRound size={18} style={{ color: 'var(--champagne)' }} />
          <h2 className="font-display" style={{ fontSize: '1.65rem', margin: 0, fontWeight: 600 }}>Security &amp; Encryption</h2>
        </div>

        <div className="chip chip-secure" style={{ alignSelf: 'flex-start', padding: '6px 12px' }}>
          <Lock size={13} /> Messages encrypted at rest with per-conversation AES-256-GCM keys
        </div>

        {secErr && <div className="alert-error">{secErr}</div>}
        {secMsg && <div className="alert-success">{secMsg}</div>}

        <form onSubmit={(e) => void changePassword(e)} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10 }}>
          <input type="password" className="pill-input" placeholder="Current password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required />
          <input type="password" className="pill-input" placeholder="New password (8+)" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
          <input type="password" className="pill-input" placeholder="Confirm new password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required />
          <button type="submit" className="btn-ivory">Update Password</button>
        </form>

        <div style={{ borderTop: '1px solid var(--glass-border)', paddingTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '0.88rem', fontWeight: 600 }}>Active Sessions ({sessions.length})</span>
            {sessions.length > 1 && (
              <button type="button" className="btn-glass btn-sm" onClick={() => void revokeOthers()}>
                Sign out other devices
              </button>
            )}
          </div>
          {sessions.map((s) => (
            <div key={s.id} className="glass-panel" style={{ padding: '10px 14px', fontSize: '0.8rem', display: 'flex', justifyContent: 'space-between', gap: 10 }}>
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--ivory-muted)' }}>
                {s.userAgent}
              </span>
              <span className="chip">{s.isCurrent ? 'This device' : 'Active'}</span>
            </div>
          ))}
        </div>

        {reports.length > 0 && (
          <div style={{ borderTop: '1px solid var(--glass-border)', paddingTop: 12 }}>
            <div style={{ fontSize: '0.88rem', fontWeight: 600, marginBottom: 6 }}>Submitted Safety Reports ({reports.length})</div>
            {reports.map((r) => (
              <div key={r.id} style={{ fontSize: '0.78rem', color: 'var(--ivory-faint)', padding: '3px 0' }}>
                {r.targetType} · {r.reason} · status: {r.status}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Delete Account */}
      <form onSubmit={(e) => void deleteAccount(e)} className="glass-card" style={{ padding: 24, borderColor: 'rgba(242,132,143,0.38)', display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <ShieldAlert size={18} style={{ color: 'var(--danger)' }} />
          <h2 className="font-display" style={{ fontSize: '1.6rem', margin: 0, fontWeight: 600, color: '#ffdce0' }}>
            Delete Account
          </h2>
        </div>
        <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--ivory-muted)' }}>
          Permanently deletes your profile, posts, photos, encrypted chats, friends, and active sessions. This cannot be undone.
        </p>
        {delErr && <div className="alert-error">{delErr}</div>}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10 }}>
          <input type="password" className="pill-input" placeholder="Current password" value={delPassword} onChange={(e) => setDelPassword(e.target.value)} required />
          <input type="text" className="pill-input" placeholder="Type DELETE to confirm" value={delConfirm} onChange={(e) => setDelConfirm(e.target.value)} required />
          <button type="submit" className="btn-danger" style={{ height: 46 }}>
            <Trash2 size={15} /><span>Delete Forever</span>
          </button>
        </div>
      </form>
    </div>
  );
}

export default function SettingsPage() {
  return <AppShell>{({ user, refreshMe }) => <SettingsInner user={user} refreshMe={refreshMe} />}</AppShell>;
}
