import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db';
import { generateId, generateOpaqueToken, hashSessionToken } from '@/lib/crypto';
import { sendPasswordResetEmail } from '@/lib/email';
import {
  checkRateLimit,
  csrfErrorResponse,
  getClientIp,
  jsonError,
  rateLimitResponse,
  verifySameOrigin
} from '@/lib/rateLimit';

const forgotSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address').max(120)
});

const RESET_TTL_MS = 30 * 60 * 1000; // 30 minutes

export async function POST(req: Request) {
  if (!verifySameOrigin(req)) return csrfErrorResponse();

  const ip = getClientIp(req);
  const rl = checkRateLimit(`forgot:${ip}`, 6, 15 * 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return jsonError('Invalid JSON payload', 400);
  }

  const parsed = forgotSchema.safeParse(raw);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message ?? 'Enter a valid email', 400);
  }

  const { email } = parsed.data;
  const db = getDb();
  const now = Date.now();

  // Always return the same generic success message to prevent email enumeration
  const genericOk = NextResponse.json({
    ok: true,
    message: 'If an account exists with that email, a password reset link has been sent.'
  });

  const user = db
    .prepare('SELECT id, email FROM users WHERE email = ? AND is_demo = 0')
    .get(email) as { id: string; email: string } | undefined;

  if (!user) return genericOk;

  // Clean expired tokens and invalidate previous unused tokens for this user
  db.prepare('DELETE FROM password_resets WHERE expires_at <= ? OR (user_id = ? AND used_at IS NULL)').run(now, user.id);

  const rawToken = generateOpaqueToken(32);
  const tokenHash = hashSessionToken(rawToken);

  db.prepare(
    `INSERT INTO password_resets (id, user_id, token_hash, expires_at, used_at, created_at)
     VALUES (?, ?, ?, ?, NULL, ?)`
  ).run(generateId(), user.id, tokenHash, now + RESET_TTL_MS, now);

  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? 'localhost:3000';
  const proto = req.headers.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https');
  const resetUrl = `${proto}://${host}/reset-password?token=${encodeURIComponent(rawToken)}`;

  await sendPasswordResetEmail(user.email, resetUrl);
  return genericOk;
}
