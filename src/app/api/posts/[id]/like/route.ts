import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { requireApiAuth } from '@/lib/auth';
import { isUuid } from '@/lib/validation';
import { checkRateLimit, csrfErrorResponse, jsonError, rateLimitResponse, verifySameOrigin } from '@/lib/rateLimit';

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!verifySameOrigin(req)) return csrfErrorResponse();
  const { user, error } = await requireApiAuth();
  if (error) return error;

  const rl = checkRateLimit(`like:${user.id}`, 60, 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  const { id } = await context.params;
  if (!isUuid(id)) return jsonError('Invalid post ID', 400);

  const db = getDb();
  const exists = db.prepare('SELECT id FROM posts WHERE id = ?').get(id);
  if (!exists) return jsonError('Post not found', 404);

  const already = db
    .prepare('SELECT 1 FROM post_likes WHERE post_id = ? AND user_id = ?')
    .get(id, user.id);

  if (already) {
    db.prepare('DELETE FROM post_likes WHERE post_id = ? AND user_id = ?').run(id, user.id);
  } else {
    db.prepare('INSERT INTO post_likes (post_id, user_id, created_at) VALUES (?, ?, ?)').run(id, user.id, Date.now());
  }

  const count = (db.prepare('SELECT COUNT(*) AS c FROM post_likes WHERE post_id = ?').get(id) as { c: number }).c;
  return NextResponse.json({ liked: !already, likeCount: count });
}
