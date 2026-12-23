'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Mail } from 'lucide-react';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [doneMsg, setDoneMsg] = useState('');

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setDoneMsg('');
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? 'Could not send reset link.');
      } else {
        setDoneMsg(data.message ?? 'If an account exists with that email, a reset link has been sent.');
      }
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setBusy(false);
    }
  }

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
          Forgot Password
        </h1>
        <div className="divider-ornament" style={{ margin: '10px 0 22px' }}>
          <span className="serif-subtitle" style={{ fontSize: '1rem' }}>We&apos;ll email you a reset link</span>
        </div>

        <form onSubmit={onSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {error && <div className="alert-error">{error}</div>}
          {doneMsg && <div className="alert-success">{doneMsg}</div>}

          <div className="pill-input-wrap">
            <span className="pill-icon"><Mail size={17} /></span>
            <input
              type="email"
              className="pill-input has-left"
              placeholder="Enter your Gmail / Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
            />
          </div>

          <button type="submit" className="btn-ivory" disabled={busy} style={{ width: '100%', marginTop: 4 }}>
            <span>{busy ? 'Sending…' : 'Send Reset Link'}</span>
            {!busy && <ArrowRight size={17} />}
          </button>

          <Link href="/login" className="btn-glass" style={{ width: '100%', height: 42 }}>
            <ArrowLeft size={15} />
            <span>Back to Login</span>
          </Link>
        </form>
      </div>
    </main>
  );
}
