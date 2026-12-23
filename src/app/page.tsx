import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getSessionUser } from '@/lib/auth';
import { ArrowRight, Globe2, Lock, QrCode, Sparkles } from 'lucide-react';

export default async function HomePage() {
  const user = await getSessionUser();
  if (user) {
    redirect(`/u/${user.username}`);
  }

  return (
    <main
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '32px 18px'
      }}
    >
      <div
        className="glass-card"
        style={{
          width: '100%',
          maxWidth: 920,
          padding: 'clamp(28px, 5vw, 56px)',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
          gap: 36,
          alignItems: 'center'
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/webdrop-logo.png"
              alt="Webdrop"
              style={{
                width: 46,
                height: 46,
                borderRadius: 14,
                border: '1px solid rgba(246,226,205,0.4)'
              }}
            />
            <span
              className="font-display"
              style={{ fontSize: '2rem', fontWeight: 600, letterSpacing: '0.01em' }}
            >
              Webdrop
            </span>
          </div>

          <h1
            className="font-display"
            style={{
              fontSize: 'clamp(2.5rem, 5vw, 3.6rem)',
              lineHeight: 1.02,
              fontWeight: 600,
              margin: 0
            }}
          >
            Meet the world,
            <br />
            <span className="serif-subtitle" style={{ fontWeight: 400 }}>
              one drop at a time.
            </span>
          </h1>

          <p style={{ margin: 0, color: 'var(--ivory-muted)', lineHeight: 1.65, fontSize: '0.96rem', maxWidth: 420 }}>
            Discover friends internationally by country, age (13+), language, and gender. Share
            classic square photo stories, connect instantly with QR codes, and chat privately with
            encrypted messaging.
          </p>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 6 }}>
            <Link href="/register" className="btn-ivory">
              <span>Create Account</span>
              <ArrowRight size={17} />
            </Link>
            <Link href="/login" className="btn-glass" style={{ height: 46, padding: '0 24px' }}>
              Sign In
            </Link>
          </div>
        </div>

        <div style={{ display: 'grid', gap: 12 }}>
          {[
            { icon: Globe2, title: 'Global Discovery', desc: 'Filter profiles by country, age (13+), gender, and language.' },
            { icon: QrCode, title: 'Instant QR Connect', desc: 'Share or scan a personal QR card to jump straight to any profile.' },
            { icon: Sparkles, title: 'Classic Photo Stories', desc: 'Square 1:1 photo posts with subtle film filters, likes, and comments.' },
            { icon: Lock, title: 'Encrypted Messaging', desc: 'Private chats secured with per-conversation AES-256-GCM encryption.' }
          ].map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="glass-panel"
                style={{ padding: '14px 16px', display: 'flex', gap: 14, alignItems: 'flex-start' }}
              >
                <div
                  style={{
                    width: 36,
                    height: 36,
                    minWidth: 36,
                    borderRadius: 12,
                    background: 'rgba(246, 226, 205, 0.14)',
                    border: '1px solid rgba(246, 226, 205, 0.24)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'var(--champagne)'
                  }}
                >
                  <Icon size={17} />
                </div>
                <div>
                  <div style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--ivory-strong)' }}>
                    {feat.title}
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--ivory-muted)', marginTop: 2, lineHeight: 1.45 }}>
                    {feat.desc}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </main>
  );
}
