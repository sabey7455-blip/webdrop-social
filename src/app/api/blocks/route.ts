import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { requireApiAuth } from '@/lib/auth';
import { blockSchema } from '@/lib/validation';
import { csrfErrorResponse, jsonError, verifySameOrigin } from '@/lib/rateLimit';

export async function POST(req: Request) {
  if (!verifySameOrigin(req)) return csrfErrorResponse();
  const { user, error } = await requireApiAuth();
  if (error) return error;

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return jsonError('Invalid JSON payload', 400);
  }

  const parsed = blockSchema.safeParse(raw);
  if (!parsed.success) return jsonError('Invalid user ID', 400);
  const { targetUserId } = parsed.data;
  if (targetUserId === user.id) return jsonError('Cannot block yourself', 400);

  const db = getDb();
  const tx = db.transaction(() => {
    db.prepare('INSERT OR IGNORE INTO blocks (blocker_id, blocked_id, created_at) VALUES (?, ?, ?)').run(
      user.id,
      targetUserId,
      Date.now()
    );
    // Remove existing friend connections between the two users
    db.prepare(
      `DELETE FROM connections WHERE (requester_id = ? AND recipient_id = ?) OR (requester_id = ? AND recipient_id = ?)`
    ).run(user.id, targetUserId, targetUserId, user.id);
  });
  tx();

  return NextResponse.json({ ok: true });
}
