import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { requireApiAuth } from '@/lib/auth';
import { generateId } from '@/lib/crypto';
import { isBlockedBetween } from '@/lib/social';
import { connectionRequestSchema } from '@/lib/validation';
import {
  checkRateLimit,
  csrfErrorResponse,
  jsonError,
  rateLimitResponse,
  verifySameOrigin
} from '@/lib/rateLimit';

export async function POST(req: Request) {
  if (!verifySameOrigin(req)) return csrfErrorResponse();
  const { user, error } = await requireApiAuth();
  if (error) return error;

  const rl = checkRateLimit(`conn-req:${user.id}`, 25, 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return jsonError('Invalid JSON payload', 400);
  }

  const parsed = connectionRequestSchema.safeParse(raw);
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? 'Invalid request', 400);

  const { targetUserId, kind } = parsed.data;
  if (targetUserId === user.id) return jsonError('You cannot send a request to yourself.', 400);

  const db = getDb();
  const target = db.prepare('SELECT id FROM users WHERE id = ?').get(targetUserId);
  if (!target) return jsonError('User not found.', 404);

  if (isBlockedBetween(user.id, targetUserId)) {
    return jsonError('Unable to send a request to this user.', 403);
  }

  const existing = db
    .prepare(
      `SELECT id, requester_id, recipient_id, status FROM connections
       WHERE kind = ? AND (
         (requester_id = ? AND recipient_id = ?) OR
         (requester_id = ? AND recipient_id = ?)
       )`
    )
    .get(kind, user.id, targetUserId, targetUserId, user.id) as
    | { id: string; requester_id: string; recipient_id: string; status: 'pending' | 'accepted' }
    | undefined;

  if (existing) {
    if (existing.status === 'accepted') {
      return jsonError(`Already connected as ${kind}.`, 409);
    }
    if (existing.requester_id === user.id) {
      return jsonError(`Your ${kind} request is already pending.`, 409);
    }
    // Recipient had already sent us a request — accept mutually on explicit response route
    return jsonError(`This user already sent you a ${kind} request. Check your Incoming Requests to accept.`, 409);
  }

  const id = generateId();
  const now = Date.now();
  db.prepare(
    `INSERT INTO connections (id, requester_id, recipient_id, kind, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, 'pending', ?, ?)`
  ).run(id, user.id, targetUserId, kind, now, now);

  return NextResponse.json({ id, status: 'pending', kind }, { status: 201 });
}
