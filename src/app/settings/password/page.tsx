'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, KeyRound } from 'lucide-react';
import { AppShell } from '@/components/AppShell';

function ChangePasswordInner() {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMsg('');
    setErr('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/profile/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword })
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error ?? 'Could not update password.');
      } else {
        setMsg(`Password updated. Signed out of ${data.revokedOtherSessions ?? 0} other session(s).`);
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
      }
    } catch {
      setErr('Network error updating password.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div style={{ maxWidth: 460, margin: '24px auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <Link href="/settings" className="btn-glass btn-sm" style={{ alignSelf: 'flex-start' }}>
        <ArrowLeft size={15} />
        <span>Back to Settings</span>
      </Link>

      <form onSubmit={(e) => void handleSubmit(e)} className="glass-card" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <KeyRound size={18} style={{ color: 'var(--champagne)' }} />
          <h1 className="font-display" style={{ fontSize: '1.8rem', margin: 0, fontWeight: 600 }}>Change Password</h1>
        </div>

        {err && <div className="alert-error">{err}</div>}
        {msg && <div className="alert-success">{msg}</div>}

        <input
          type="password"
          className="pill-input"
          placeholder="Current Password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          required
        />
        <input
          type="password"
          className="pill-input"
          placeholder="New Password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          required
        />
        <input
          type="password"
          className="pill-input"
          placeholder="Confirm Password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          required
        />

        <button type="submit" className="btn-ivory" disabled={submitting}>
          {submitting ? 'Updating…' : 'Update Password'}
        </button>
      </form>
    </div>
  );
}

export default function ChangePasswordPage() {
  return <AppShell>{() => <ChangePasswordInner />}</AppShell>;
}
