import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { clearSessionCookie, requireApiAuth } from '@/lib/auth';
import { verifyPassword } from '@/lib/crypto';
import { deleteAccountSchema } from '@/lib/validation';
import { deleteStoredFile } from '@/lib/media';
import {
  checkRateLimit,
  csrfErrorResponse,
  jsonError,
  rateLimitResponse,
  verifySameOrigin
} from '@/lib/rateLimit';

export async function DELETE(req: Request) {
  if (!verifySameOrigin(req)) return csrfErrorResponse();
  const { user, error } = await requireApiAuth();
  if (error) return error;

  const rl = checkRateLimit(`del-acct:${user.id}`, 5, 15 * 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return jsonError('Invalid JSON payload', 400);
  }

  const parsed = deleteAccountSchema.safeParse(raw);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message ?? 'Confirmation required', 400);
  }

  const db = getDb();
  const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(user.id) as { password_hash: string };
  if (!verifyPassword(parsed.data.password, row.password_hash)) {
    return jsonError('Incorrect password.', 401);
  }

  // Gather all media files owned by the user or inside conversations that will cascade-delete
  const files = db
    .prepare(
      `SELECT DISTINCT m.stored_name
       FROM media m
       LEFT JOIN conversations c ON c.id = m.conversation_id
       WHERE m.owner_id = ? OR c.user_a = ? OR c.user_b = ?`
    )
    .all(user.id, user.id, user.id) as Array<{ stored_name: string }>;

  // Delete media rows that belonged to the other participant in deleted conversations too
  const tx = db.transaction(() => {
    db.prepare(
      `DELETE FROM media WHERE conversation_id IN (SELECT id FROM conversations WHERE user_a = ? OR user_b = ?)`
    ).run(user.id, user.id);
    db.prepare('DELETE FROM users WHERE id = ?').run(user.id);
  });
  tx();

  for (const f of files) deleteStoredFile(f.stored_name);

  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res);
  return res;
}
