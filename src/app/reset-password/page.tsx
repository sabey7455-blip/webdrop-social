'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, ArrowRight, Eye, EyeOff, Lock } from 'lucide-react';

function ResetForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') ?? '';

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, newPassword, confirmPassword })
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? 'Could not reset password.');
      } else {
        setDone(true);
      }
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  if (!token) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="alert-error">Missing reset token. Please request a new password reset link.</div>
        <Link href="/forgot-password" className="btn-ivory" style={{ width: '100%' }}>
          Request New Link
        </Link>
      </div>
    );
  }

  if (done) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="alert-success">
          Your password has been updated! Please sign in with your new password.
        </div>
        <Link href="/login" className="btn-ivory" style={{ width: '100%' }}>
          <span>Go to Login</span>
          <ArrowRight size={17} />
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {error && <div className="alert-error">{error}</div>}

      <div className="pill-input-wrap">
        <span className="pill-icon"><Lock size={17} /></span>
        <input
          type={showPw ? 'text' : 'password'}
          className="pill-input has-left has-right"
          placeholder="New password (min 8 chars + number)"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          minLength={8}
          required
          autoComplete="new-password"
        />
        <button
          type="button"
          className="icon-right-btn"
          onClick={() => setShowPw((v) => !v)}
          aria-label={showPw ? 'Hide password' : 'Show password'}
        >
          {showPw ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </div>

      <div className="pill-input-wrap">
        <span className="pill-icon"><Lock size={17} /></span>
        <input
          type={showPw ? 'text' : 'password'}
          className="pill-input has-left"
          placeholder="Confirm new password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          minLength={8}
          required
          autoComplete="new-password"
        />
      </div>

      <button type="submit" className="btn-ivory" disabled={busy} style={{ width: '100%', marginTop: 4 }}>
        <span>{busy ? 'Resetting…' : 'Reset Password'}</span>
        {!busy && <ArrowRight size={17} />}
      </button>

      <Link href="/login" className="btn-glass" style={{ width: '100%', height: 42 }}>
        <ArrowLeft size={15} />
        <span>Back to Login</span>
      </Link>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <main style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '28px 16px' }}>
      <div className="glass-card" style={{ width: '100%', maxWidth: 440, padding: '38px 32px' }}>
        <Link href="/" style={{ display: 'flex', justifyContent: 'center', marginBottom: 14 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/webdrop-logo.png"
            alt="Webdrop"
            style={{ width: 46, height: 46, borderRadius: 14, border: '1px solid rgba(246,226,205,0.4)' }}
          />
        </Link>

        <h1 className="font-display" style={{ textAlign: 'center', fontSize: '2.35rem', fontWeight: 600, margin: 0, lineHeight: 1.05 }}>
          Reset Password
        </h1>
        <div className="divider-ornament" style={{ margin: '10px 0 22px' }}>
          <span className="serif-subtitle" style={{ fontSize: '1rem' }}>Choose a new password</span>
        </div>

        <Suspense fallback={<div style={{ textAlign: 'center', color: 'var(--ivory-muted)' }}>Loading…</div>}>
          <ResetForm />
        </Suspense>
      </div>
    </main>
  );
}
