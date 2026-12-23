import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { getDb } from './db';
import { generateId, generateOpaqueToken, hashSessionToken } from './crypto';
import { safeParseInterests } from './social';

export const SESSION_COOKIE_NAME = 'webdrop_session';
const SHORT_SESSION_MS = 365 * 24 * 60 * 60 * 1000;    // Stay signed in until explicit logout
const REMEMBER_SESSION_MS = 365 * 24 * 60 * 60 * 1000; // 1 year persistent session

export type UserRole = 'user' | 'admin';
export type UserStatus = 'active' | 'suspended' | 'banned';

export interface AuthUser {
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
  avatarMediaId: string | null;
  avatarUrl: string | null;
  role: UserRole;
  status: UserStatus;
  createdAt: number;
  lastActiveAt: number;
  sessionId: string;
}

interface RawSessionRow {
  session_id: string;
  expires_at: number;
  id: string;
  email: string;
  username: string;
  display_name: string;
  age: number;
  gender: string;
  country: string;
  city: string;
  native_language: string;
  learning_language: string;
  looking_for: string;
  bio: string;
  interests_json: string;
  avatar_media_id: string | null;
  avatar_url: string | null;
  role: UserRole;
  status: UserStatus;
  suspended_until: number | null;
  ban_reason: string | null;
  created_at: number;
  last_active_at: number;
}

export function getConfiguredAdminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isConfiguredAdminEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return false;
  return getConfiguredAdminEmails().includes(normalized);
}

export function promoteIfConfiguredAdmin(userId: string, email: string, currentRole: UserRole): UserRole {
  if (currentRole === 'admin') return 'admin';
  if (!isConfiguredAdminEmail(email)) return currentRole;
  getDb().prepare(`UPDATE users SET role = 'admin' WHERE id = ?`).run(userId);
  return 'admin';
}

export async function getSessionUser(): Promise<AuthUser | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken || rawToken.length < 20 || rawToken.length > 128) return null;

  const db = getDb();
  const tokenHash = hashSessionToken(rawToken);
  const now = Date.now();

  const row = db
    .prepare(
      `
      SELECT
        s.id AS session_id,
        s.expires_at,
        u.id, u.email, u.username, u.display_name, u.age, u.gender, u.country, u.city,
        u.native_language, u.learning_language, u.looking_for, u.bio, u.interests_json,
        u.avatar_media_id, u.avatar_url, u.role, u.status, u.suspended_until, u.ban_reason,
        u.created_at, u.last_active_at
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ?
    `
    )
    .get(tokenHash) as RawSessionRow | undefined;

  if (!row) return null;
  if (row.expires_at <= now) {
    db.prepare('DELETE FROM sessions WHERE id = ?').run(row.session_id);
    return null;
  }

  let effectiveStatus: UserStatus = row.status;
  if (row.status === 'banned') {
    db.prepare('DELETE FROM sessions WHERE id = ?').run(row.session_id);
    return null;
  }
  if (row.status === 'suspended') {
    if (row.suspended_until !== null && row.suspended_until <= now) {
      db.prepare(
        `UPDATE users SET status = 'active', suspended_until = NULL, ban_reason = NULL WHERE id = ?`
      ).run(row.id);
      effectiveStatus = 'active';
    } else {
      db.prepare('DELETE FROM sessions WHERE id = ?').run(row.session_id);
      return null;
    }
  }

  const effectiveRole = promoteIfConfiguredAdmin(row.id, row.email, row.role);

  // Update last_active_at occasionally (every >60s)
  if (now - row.last_active_at > 60_000) {
    db.prepare('UPDATE users SET last_active_at = ? WHERE id = ?').run(now, row.id);
  }

  return {
    id: row.id,
    email: row.email,
    username: row.username,
    displayName: row.display_name,
    age: row.age,
    gender: row.gender,
    country: row.country,
    city: row.city,
    nativeLanguage: row.native_language,
    learningLanguage: row.learning_language,
    lookingFor: row.looking_for,
    bio: row.bio,
    interests: safeParseInterests(row.interests_json),
    avatarMediaId: row.avatar_media_id,
    avatarUrl: row.avatar_url,
    role: effectiveRole,
    status: effectiveStatus,
    createdAt: row.created_at,
    lastActiveAt: row.last_active_at,
    sessionId: row.session_id
  };
}

export function createSession(
  userId: string,
  userAgent: string,
  rememberMe: boolean
): { rawToken: string; expiresAt: number; sessionId: string } {
  const db = getDb();
  const now = Date.now();
  // Opportunistic expired session cleanup
  db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now);

  const sessionId = generateId();
  const rawToken = generateOpaqueToken(32);
  const tokenHash = hashSessionToken(rawToken);
  const ttl = rememberMe ? REMEMBER_SESSION_MS : SHORT_SESSION_MS;
  const expiresAt = now + ttl;

  db.prepare(
    `INSERT INTO sessions (id, user_id, token_hash, user_agent, remember_me, expires_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(sessionId, userId, tokenHash, userAgent.slice(0, 180), rememberMe ? 1 : 0, expiresAt, now);

  return { rawToken, expiresAt, sessionId };
}

export function attachSessionCookie(res: NextResponse, rawToken: string, expiresAt: number) {
  res.cookies.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: new Date(expiresAt)
  });
}

export function clearSessionCookie(res: NextResponse) {
  res.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0
  });
}

export async function requireApiAuth(): Promise<
  { user: AuthUser; error: null } | { user: null; error: NextResponse }
> {
  const user = await getSessionUser();
  if (!user) {
    return {
      user: null,
      error: NextResponse.json({ error: 'Authentication required' }, { status: 401 })
    };
  }
  return { user, error: null };
}

export async function requireAdminApiAuth(): Promise<
  { user: AuthUser; error: null } | { user: null; error: NextResponse }
> {
  const { user, error } = await requireApiAuth();
  if (error) return { user: null, error };
  if (user.role !== 'admin') {
    return {
      user: null,
      error: NextResponse.json({ error: 'Admin access required' }, { status: 403 })
    };
  }
  return { user, error: null };
}
