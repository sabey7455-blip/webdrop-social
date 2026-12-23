import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { generateId, hashPassword } from '@/lib/crypto';
import { attachSessionCookie, createSession, isConfiguredAdminEmail } from '@/lib/auth';
import { registerSchema } from '@/lib/validation';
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
  const rl = checkRateLimit(`register:${ip}`, 8, 15 * 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return jsonError('Invalid JSON payload', 400);
  }

  const parsed = registerSchema.safeParse(raw);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return jsonError(first?.message ?? 'Invalid registration data', 400);
  }

  const d = parsed.data;
  const db = getDb();

  const existingEmail = db.prepare('SELECT id FROM users WHERE email = ?').get(d.email);
  if (existingEmail) return jsonError('An account with that email already exists.', 409);

  const existingUsername = db.prepare('SELECT id FROM users WHERE username = ?').get(d.username);
  if (existingUsername) return jsonError('That username is already taken.', 409);

  const userId = generateId();
  const now = Date.now();
  const passwordHash = hashPassword(d.password);
  const role = isConfiguredAdminEmail(d.email) ? 'admin' : 'user';

  db.prepare(
    `INSERT INTO users (
      id, email, username, password_hash, display_name, age, gender, country, city,
      native_language, learning_language, looking_for, bio, interests_json,
      avatar_media_id, avatar_url, is_demo, role, status, suspended_until, ban_reason,
      created_at, last_active_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?, 'language', '', '[]', NULL, NULL, 0, ?, 'active', NULL, NULL, ?, ?)`
  ).run(
    userId,
    d.email,
    d.username,
    passwordHash,
    d.displayName,
    d.age,
    d.gender,
    d.country.toUpperCase(),
    d.nativeLanguage,
    d.learningLanguage,
    role,
    now,
    now
  );

  const ua = req.headers.get('user-agent') ?? '';
  const session = createSession(userId, ua, true);

  const res = NextResponse.json(
    {
      user: {
        id: userId,
        email: d.email,
        username: d.username,
        displayName: d.displayName,
        age: d.age,
        gender: d.gender,
        country: d.country.toUpperCase(),
        nativeLanguage: d.nativeLanguage,
        learningLanguage: d.learningLanguage,
        role,
        status: 'active' as const
      }
    },
    { status: 201 }
  );
  attachSessionCookie(res, session.rawToken, session.expiresAt);
  return res;
}
