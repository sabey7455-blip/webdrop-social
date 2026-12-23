'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Eye, EyeOff, Lock, Mail } from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, rememberMe })
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? 'Could not sign in.');
      } else {
        router.replace('/feed');
      }
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '28px 16px'
      }}
    >
      <div className="glass-card" style={{ width: '100%', maxWidth: 440, padding: '38px 32px' }}>
        <Link href="/" style={{ display: 'flex', justifyContent: 'center', marginBottom: 14 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/webdrop-logo.png"
            alt="Webdrop"
            style={{
              width: 48,
              height: 48,
              borderRadius: 15,
              border: '1px solid rgba(246,226,205,0.4)'
            }}
          />
        </Link>

        <h1 className="font-display" style={{ textAlign: 'center', fontSize: '2.6rem', fontWeight: 600, margin: 0, lineHeight: 1.05 }}>
          Welcome Back
        </h1>
        <div className="divider-ornament" style={{ margin: '10px 0 24px' }}>
          <span className="serif-subtitle" style={{ fontSize: '1.08rem' }}>Glad to see you again</span>
        </div>

        <form onSubmit={onSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {error && <div className="alert-error">{error}</div>}

          <div className="pill-input-wrap">
            <span className="pill-icon"><Mail size={17} /></span>
            <input
              type="email"
              className="pill-input has-left"
              placeholder="Email Address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
            />
          </div>

          <div className="pill-input-wrap">
            <span className="pill-icon"><Lock size={17} /></span>
            <input
              type={showPw ? 'text' : 'password'}
              className="pill-input has-left has-right"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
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

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '2px 4px', fontSize: '0.84rem' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', color: 'var(--ivory-muted)' }}>
              <input
                type="checkbox"
                className="wd-checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
              />
              <span>Remember me</span>
            </label>
            <Link href="/forgot-password" style={{ color: 'var(--champagne)', fontSize: '0.8rem', fontWeight: 500 }}>
              Forgot password?
            </Link>
          </div>

          <button type="submit" className="btn-ivory" disabled={busy} style={{ width: '100%', marginTop: 6 }}>
            <span>{busy ? 'Signing in…' : 'Login'}</span>
            {!busy && <ArrowRight size={17} />}
          </button>

          <div className="divider-ornament" style={{ margin: '6px 0' }}>
            <span style={{ fontSize: '0.82rem' }}>or</span>
          </div>

          <Link href="/register" className="btn-glass" style={{ width: '100%', height: 44 }}>
            <span style={{ color: 'var(--ivory-muted)' }}>Don&apos;t have an account?</span>
            <strong style={{ color: 'var(--ivory-strong)' }}>Sign up</strong>
          </Link>
        </form>
      </div>
    </main>
  );
}
