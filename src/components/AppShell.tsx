'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Camera,
  Compass,
  LogOut,
  MessageCircle,
  QrCode,
  Shield,
  User as UserIcon
} from 'lucide-react';

export interface ClientUser {
  id: string;
  email: string;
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
  role?: 'user' | 'admin';
}

interface AppShellProps {
  children: (ctx: { user: ClientUser; refreshMe: () => Promise<void> }) => React.ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<ClientUser | null>(null);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [pendingRequests, setPendingRequests] = useState(0);
  const [loading, setLoading] = useState(true);

  const refreshMe = async () => {
    try {
      const res = await fetch('/api/auth/me', { cache: 'no-store' });
      const data = await res.json();
      if (!data.user) {
        router.replace('/login');
        return;
      }
      setUser(data.user);
      setUnreadMessages(data.unreadMessages ?? 0);
      setPendingRequests(data.pendingRequests ?? 0);
    } catch {
      router.replace('/login');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refreshMe();
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') void refreshMe();
    }, 15_000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.replace('/login');
  }

  if (loading || !user) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div className="glass-card" style={{ padding: '26px 38px', display: 'flex', alignItems: 'center', gap: 14 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/webdrop-logo.png" alt="Webdrop" style={{ width: 34, height: 34, borderRadius: 10 }} />
          <span className="font-display" style={{ fontSize: '1.35rem', letterSpacing: '0.02em' }}>
            Opening Webdrop…
          </span>
        </div>
      </div>
    );
  }

  const dockTabs = [
    { href: '/feed', label: 'Feed', icon: Camera, badge: 0 },
    { href: '/discover', label: 'Discover', icon: Compass, badge: 0 },
    { href: '/qr', label: 'QR', icon: QrCode, badge: 0 },
    { href: '/messages', label: 'Chat', icon: MessageCircle, badge: unreadMessages },
    { href: `/u/${user.username}`, label: 'Profile', icon: UserIcon, badge: pendingRequests },
    ...(user.role === 'admin' ? [{ href: '/admin', label: 'Admin', icon: Shield, badge: 0 }] : [])
  ];

  return (
    <div className="app-shell">
      {/* Slim iOS-style Top Bar */}
      <header className="ios-topbar glass-card">
        <Link href="/feed" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/webdrop-logo.png"
            alt="Webdrop logo"
            style={{ width: 30, height: 30, borderRadius: 9, border: '1px solid rgba(246,226,205,0.34)' }}
          />
          <span className="font-display" style={{ fontSize: '1.35rem', fontWeight: 600, lineHeight: 1 }}>
            Webdrop
          </span>
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          title="Log out"
          aria-label="Log out"
          className="btn-glass btn-sm"
          style={{ width: 34, height: 34, padding: 0 }}
        >
          <LogOut size={15} />
        </button>
      </header>

      {/* Page Body */}
      <main className="main-content">{children({ user, refreshMe })}</main>

      {/* Floating Bottom Glass Navigation Dock */}
      <nav
        className="ios-dock glass-modal"
        aria-label="Primary navigation"
        style={{ gridTemplateColumns: `repeat(${dockTabs.length}, minmax(0, 1fr))` }}
      >
        {dockTabs.map((tab) => {
          const Icon = tab.icon;
          const active = pathname === tab.href || (tab.href !== '/' && pathname.startsWith(tab.href + '/'));
          return (
            <Link key={tab.href} href={tab.href} className={`ios-tab${active ? ' active' : ''}`}>
              <Icon size={19} strokeWidth={1.85} />
              <span>{tab.label}</span>
              {tab.badge > 0 && (
                <span className="nav-badge ios-tab-badge">
                  {tab.badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
