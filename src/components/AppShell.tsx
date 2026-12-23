'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Camera,
  Compass,
  HeartHandshake,
  LogOut,
  MessageCircle,
  QrCode,
  Settings,
  Shield,
  User as UserIcon
} from 'lucide-react';
import { AdminBadge } from './AdminBadge';
import { Avatar } from './Avatar';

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

  const navItems = [
    { href: '/feed', label: 'Feed', icon: Camera, badge: 0 },
    { href: '/discover', label: 'Discover', icon: Compass, badge: 0 },
    { href: '/messages', label: 'Messages', icon: MessageCircle, badge: unreadMessages },
    { href: '/connections', label: 'Friends', icon: HeartHandshake, badge: pendingRequests },
    { href: '/qr', label: 'QR Connect', icon: QrCode, badge: 0 },
    { href: `/u/${user.username}`, label: 'My Profile', icon: UserIcon, badge: 0 },
    { href: '/settings', label: 'Settings', icon: Settings, badge: 0 },
    ...(user.role === 'admin' ? [{ href: '/admin', label: 'Admin', icon: Shield, badge: 0 }] : [])
  ];

  const mobileTabs = [
    { href: '/feed', label: 'Feed', icon: Camera, badge: 0 },
    { href: '/discover', label: 'Discover', icon: Compass, badge: 0 },
    { href: '/qr', label: 'QR', icon: QrCode, badge: 0 },
    { href: '/messages', label: 'Chat', icon: MessageCircle, badge: unreadMessages },
    { href: `/u/${user.username}`, label: 'Profile', icon: UserIcon, badge: pendingRequests }
  ];

  return (
    <div className="app-shell">
      {/* Desktop Left Glass Rail */}
      <aside className="sidebar-nav glass-card">
        <Link href="/feed" style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '4px 8px 20px' }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/webdrop-logo.png"
            alt="Webdrop logo"
            style={{ width: 38, height: 38, borderRadius: 12, border: '1px solid rgba(246,226,205,0.34)' }}
          />
          <div>
            <div className="font-display" style={{ fontSize: '1.6rem', lineHeight: 1, fontWeight: 600 }}>Webdrop</div>
            <div style={{ fontSize: '0.68rem', color: 'var(--ivory-faint)', letterSpacing: '0.12em', textTransform: 'uppercase', marginTop: 2 }}>
              Global Social
            </div>
          </div>
        </Link>

        <nav style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1 }}>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href + '/'));
            return (
              <Link key={item.href} href={item.href} className={`nav-link${active ? ' active' : ''}`}>
                <Icon size={18} strokeWidth={1.85} />
                <span>{item.label}</span>
                {item.badge > 0 && <span className="nav-badge">{item.badge}</span>}
              </Link>
            );
          })}
        </nav>

        <div
          style={{
            borderTop: '1px solid var(--glass-border)',
            paddingTop: 14,
            display: 'flex',
            alignItems: 'center',
            gap: 10
          }}
        >
          <Avatar src={user.avatarUrl} name={user.displayName} size={38} />
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
              <span style={{ fontSize: '0.84rem', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {user.displayName}
              </span>
              {user.role === 'admin' && <AdminBadge />}
            </div>
            <div style={{ fontSize: '0.73rem', color: 'var(--ivory-faint)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              @{user.username}
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Log out"
            className="btn-glass"
            style={{ width: 34, height: 34, padding: 0 }}
            aria-label="Log out"
          >
            <LogOut size={15} />
          </button>
        </div>
      </aside>

      {/* Mobile Top Bar */}
      <header className="mobile-topbar glass-card">
        <Link href="/feed" style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/webdrop-logo.png" alt="Webdrop" style={{ width: 30, height: 30, borderRadius: 9 }} />
          <span className="font-display" style={{ fontSize: '1.35rem', fontWeight: 600 }}>Webdrop</span>
        </Link>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {user.role === 'admin' && (
            <Link href="/admin" className="btn-glass btn-sm" style={{ padding: '0 10px', color: '#f3cf95', borderColor: 'rgba(242,206,152,0.45)' }} aria-label="Admin panel">
              <Shield size={16} />
            </Link>
          )}
          <Link href="/connections" className="btn-glass btn-sm" style={{ padding: '0 10px', position: 'relative' }} aria-label="Connections">
            <HeartHandshake size={16} />
            {pendingRequests > 0 && (
              <span className="nav-badge" style={{ position: 'absolute', top: -4, right: -4, minWidth: 17, height: 17, fontSize: '0.62rem' }}>
                {pendingRequests}
              </span>
            )}
          </Link>
          <Link href="/settings" className="btn-glass btn-sm" style={{ padding: '0 10px' }} aria-label="Settings">
            <Settings size={16} />
          </Link>
        </div>
      </header>

      {/* Page Body */}
      <main className="main-content">{children({ user, refreshMe })}</main>

      {/* Mobile Bottom Tab Bar */}
      <nav className="mobile-bottomnav glass-modal" aria-label="Primary navigation">
        {mobileTabs.map((tab) => {
          const Icon = tab.icon;
          const active = pathname === tab.href || pathname.startsWith(tab.href + '/');
          return (
            <Link key={tab.href} href={tab.href} className={`mobile-tab${active ? ' active' : ''}`}>
              <Icon size={19} strokeWidth={1.8} />
              <span>{tab.label}</span>
              {tab.badge > 0 && (
                <span className="nav-badge" style={{ position: 'absolute', top: 2, right: '18%', minWidth: 16, height: 16, fontSize: '0.6rem', padding: '0 4px' }}>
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
