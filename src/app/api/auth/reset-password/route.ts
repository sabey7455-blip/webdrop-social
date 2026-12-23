import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db';
import { hashPassword, hashSessionToken } from '@/lib/crypto';
import {
  checkRateLimit,
  csrfErrorResponse,
  getClientIp,
  jsonError,
  rateLimitResponse,
  verifySameOrigin
} from '@/lib/rateLimit';

const resetSchema = z
  .object({
    token: z.string().trim().min(20, 'Invalid or missing reset link').max(128),
    newPassword: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(128)
      .regex(/[A-Za-z]/, 'Password must include a letter')
      .regex(/[0-9]/, 'Password must include a number'),
    confirmPassword: z.string()
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword']
  });

export async function POST(req: Request) {
  if (!verifySameOrigin(req)) return csrfErrorResponse();

  const ip = getClientIp(req);
  const rl = checkRateLimit(`reset:${ip}`, 10, 15 * 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return jsonError('Invalid JSON payload', 400);
  }

  const parsed = resetSchema.safeParse(raw);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message ?? 'Invalid input', 400);
  }

  const db = getDb();
  const now = Date.now();
  const tokenHash = hashSessionToken(parsed.data.token);

  const row = db
    .prepare(
      `SELECT id, user_id, expires_at, used_at
       FROM password_resets
       WHERE token_hash = ?`
    )
    .get(tokenHash) as
    | { id: string; user_id: string; expires_at: number; used_at: number | null }
    | undefined;

  if (!row || row.used_at !== null || row.expires_at <= now) {
    return jsonError('This reset link is invalid or has expired. Please request a new one.', 400);
  }

  const newHash = hashPassword(parsed.data.newPassword);
  const tx = db.transaction(() => {
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(newHash, row.user_id);
    db.prepare('UPDATE password_resets SET used_at = ? WHERE id = ?').run(now, row.id);
    // Revoke all active sessions so old devices must sign in with the new password
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(row.user_id);
  });
  tx();

  return NextResponse.json({ ok: true });
}
