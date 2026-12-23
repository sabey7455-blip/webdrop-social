'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, AtSign, Eye, EyeOff, Lock, Mail, User } from 'lucide-react';
import { COUNTRIES, GENDERS, LANGUAGES } from '@/lib/constants';

export default function RegisterPage() {
  const router = useRouter();
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [age, setAge] = useState('18');
  const [gender, setGender] = useState('prefer-not-to-say');
  const [country, setCountry] = useState('IN');
  const [nativeLanguage, setNativeLanguage] = useState('Hindi');
  const [learningLanguage, setLearningLanguage] = useState('Japanese');
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [uStatus, setUStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle');
  const [uSuggestions, setUSuggestions] = useState<string[]>([]);

  React.useEffect(() => {
    if (username.length < 3) {
      setUStatus('idle');
      setUSuggestions([]);
      return;
    }
    setUStatus('checking');
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/auth/check-username?u=${encodeURIComponent(username)}`);
        const data = await res.json();
        if (data.available) {
          setUStatus('available');
          setUSuggestions([]);
        } else {
          setUStatus('taken');
          setUSuggestions(data.suggestions ?? []);
        }
      } catch {
        setUStatus('idle');
      }
    }, 300);
    return () => clearTimeout(t);
  }, [username]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          displayName,
          username,
          email,
          password,
          confirmPassword,
          age: Number(age),
          gender,
          country,
          nativeLanguage,
          learningLanguage,
          acceptTerms
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? 'Could not create account.');
      } else {
        router.replace(`/u/${username}`);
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
      <div className="glass-card" style={{ width: '100%', maxWidth: 480, padding: '34px 30px' }}>
        <Link href="/" style={{ display: 'flex', justifyContent: 'center', marginBottom: 10 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/webdrop-logo.png"
            alt="Webdrop"
            style={{
              width: 44,
              height: 44,
              borderRadius: 14,
              border: '1px solid rgba(246,226,205,0.4)'
            }}
          />
        </Link>

        <h1 className="font-display" style={{ textAlign: 'center', fontSize: '2.5rem', fontWeight: 600, margin: 0, lineHeight: 1.05 }}>
          Create Account
        </h1>
        <div className="divider-ornament" style={{ margin: '10px 0 22px' }}>
          <span className="serif-subtitle" style={{ fontSize: '1.08rem' }}>Join us today · 13+</span>
        </div>

        <form onSubmit={onSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {error && <div className="alert-error">{error}</div>}

          <div className="pill-input-wrap">
            <span className="pill-icon"><User size={16} /></span>
            <input
              type="text"
              className="pill-input has-left"
              placeholder="Full Name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              minLength={2}
              maxLength={50}
              required
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div className="pill-input-wrap">
              <span className="pill-icon"><AtSign size={16} /></span>
              <input
                type="text"
                className="pill-input has-left"
                placeholder="Username (e.g. aarav_01)"
                value={username}
                onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                minLength={3}
                maxLength={24}
                required
              />
            </div>
            {uStatus === 'available' && (
              <span style={{ fontSize: '0.74rem', color: 'var(--success)', paddingLeft: 10 }}>
                @{username} is available!
              </span>
            )}
            {uStatus === 'taken' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, paddingLeft: 6 }}>
                <span style={{ fontSize: '0.74rem', color: 'var(--danger)' }}>
                  @{username} is already taken. Try one of these:
                </span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {uSuggestions.map((s) => (
                    <button
                      key={s}
                      type="button"
                      className="chip"
                      style={{ cursor: 'pointer' }}
                      onClick={() => setUsername(s)}
                    >
                      @{s}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="pill-input-wrap">
            <span className="pill-icon"><Mail size={16} /></span>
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

          <div style={{ display: 'grid', gridTemplateColumns: '92px 1fr', gap: 10 }}>
            <input
              type="number"
              min={13}
              max={100}
              className="pill-input"
              placeholder="Age"
              value={age}
              onChange={(e) => setAge(e.target.value)}
              aria-label="Age (13+)"
              required
            />
            <select className="pill-select" value={gender} onChange={(e) => setGender(e.target.value)} aria-label="Gender">
              {GENDERS.map((g) => (
                <option key={g.value} value={g.value}>{g.label}</option>
              ))}
            </select>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
            <select className="pill-select" value={country} onChange={(e) => setCountry(e.target.value)} aria-label="Country">
              {COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>{c.flag} {c.name}</option>
              ))}
            </select>
            <select className="pill-select" value={nativeLanguage} onChange={(e) => setNativeLanguage(e.target.value)} aria-label="Native language">
              {LANGUAGES.map((l) => (
                <option key={l} value={l}>{l}</option>
              ))}
            </select>
            <select className="pill-select" value={learningLanguage} onChange={(e) => setLearningLanguage(e.target.value)} aria-label="Learning language">
              {LANGUAGES.map((l) => (
                <option key={l} value={l}>{l}</option>
              ))}
            </select>
          </div>

          <div className="pill-input-wrap">
            <span className="pill-icon"><Lock size={16} /></span>
            <input
              type={showPw ? 'text' : 'password'}
              className="pill-input has-left has-right"
              placeholder="Password (min 8 chars + number)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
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
              {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>

          <div className="pill-input-wrap">
            <span className="pill-icon"><Lock size={16} /></span>
            <input
              type={showPw ? 'text' : 'password'}
              className="pill-input has-left"
              placeholder="Confirm Password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              minLength={8}
              required
              autoComplete="new-password"
            />
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: '0.82rem', color: 'var(--ivory-muted)', padding: '2px 4px', cursor: 'pointer' }}>
            <input
              type="checkbox"
              className="wd-checkbox"
              checked={acceptTerms}
              onChange={(e) => setAcceptTerms(e.target.checked)}
            />
            <span>I confirm I am 13+ and agree to the <strong style={{ color: 'var(--ivory-strong)' }}>Community Guidelines &amp; Privacy</strong></span>
          </label>

          <button type="submit" className="btn-ivory" disabled={busy} style={{ width: '100%', marginTop: 4 }}>
            <span>{busy ? 'Creating Account…' : 'Sign Up'}</span>
            {!busy && <ArrowRight size={17} />}
          </button>

          <div className="divider-ornament" style={{ margin: '4px 0' }}>
            <span style={{ fontSize: '0.8rem' }}>or</span>
          </div>

          <Link href="/login" className="btn-glass" style={{ width: '100%', height: 42 }}>
            <span style={{ color: 'var(--ivory-muted)' }}>Already have an account?</span>
            <strong style={{ color: 'var(--ivory-strong)' }}>Login</strong>
          </Link>
        </form>
      </div>
    </main>
  );
}
