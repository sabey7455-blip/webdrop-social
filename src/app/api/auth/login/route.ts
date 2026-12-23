import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { verifyPassword } from '@/lib/crypto';
import {
  attachSessionCookie,
  createSession,
  promoteIfConfiguredAdmin,
  UserRole,
  UserStatus
} from '@/lib/auth';
import { loginSchema } from '@/lib/validation';
import {
  checkRateLimit,
  csrfErrorResponse,
  getClientIp,
  jsonError,
  rateLimitResponse,
  verifySameOrigin
} from '@/lib/rateLimit';

export async function POST(req: Request) {
  if (!verifySameOrigin(req)) return csrfErrorResponse();

  const ip = getClientIp(req);
  const ipLimit = checkRateLimit(`login-ip:${ip}`, 15, 15 * 60_000);
  if (!ipLimit.allowed) return rateLimitResponse(ipLimit.retryAfterSec);

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return jsonError('Invalid JSON payload', 400);
  }

  const parsed = loginSchema.safeParse(raw);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message ?? 'Invalid login input', 400);
  }

  const { email, password, rememberMe } = parsed.data;
  const acctLimit = checkRateLimit(`login-acct:${ip}:${email}`, 8, 15 * 60_000);
  if (!acctLimit.allowed) return rateLimitResponse(acctLimit.retryAfterSec);

  const db = getDb();
  const user = db
    .prepare(
      `SELECT id, email, username, display_name, password_hash, age, gender, country,
              native_language, learning_language, avatar_url, role, status, suspended_until, ban_reason
       FROM users WHERE email = ?`
    )
    .get(email) as
    | {
        id: string;
        email: string;
        username: string;
        display_name: string;
        password_hash: string;
        age: number;
        gender: string;
        country: string;
        native_language: string;
        learning_language: string;
        avatar_url: string | null;
        role: UserRole;
        status: UserStatus;
        suspended_until: number | null;
        ban_reason: string | null;
      }
    | undefined;

  const dummyHash = 'scrypt:00000000000000000000000000000000:' + '0'.repeat(128);
  const passwordValid = verifyPassword(password, user?.password_hash ?? dummyHash);
  if (!user || !passwordValid) {
    return jsonError('Invalid email or password.', 401);
  }

  const now = Date.now();
  if (user.status === 'banned') {
    const reasonText = user.ban_reason ? ` Reason: ${user.ban_reason}` : '';
    return jsonError(`This account has been permanently banned.${reasonText}`, 403);
  }
  if (user.status === 'suspended') {
    if (user.suspended_until !== null && user.suspended_until <= now) {
      db.prepare(
        `UPDATE users SET status = 'active', suspended_until = NULL, ban_reason = NULL WHERE id = ?`
      ).run(user.id);
    } else {
      const untilText = user.suspended_until
        ? ` until ${new Date(user.suspended_until).toISOString().slice(0, 10)}`
        : '';
      const reasonText = user.ban_reason ? ` Reason: ${user.ban_reason}` : '';
      return jsonError(`This account is suspended${untilText}.${reasonText}`, 403);
    }
  }

  const effectiveRole = promoteIfConfiguredAdmin(user.id, user.email, user.role);

  const ua = req.headers.get('user-agent') ?? '';
  const session = createSession(user.id, ua, rememberMe);
  db.prepare('UPDATE users SET last_active_at = ? WHERE id = ?').run(now, user.id);

  const res = NextResponse.json({
    user: {
      id: user.id,
      email: user.email,
      username: user.username,
      displayName: user.display_name,
      age: user.age,
      gender: user.gender,
      country: user.country,
      nativeLanguage: user.native_language,
      learningLanguage: user.learning_language,
      avatarUrl: user.avatar_url,
      role: effectiveRole,
      status: 'active' as const
    }
  });
  attachSessionCookie(res, session.rawToken, session.expiresAt);
  return res;
}
