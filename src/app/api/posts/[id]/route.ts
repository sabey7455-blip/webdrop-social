import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { requireApiAuth } from '@/lib/auth';
import { deleteStoredFile } from '@/lib/media';
import { isUuid } from '@/lib/validation';
import { csrfErrorResponse, jsonError, verifySameOrigin } from '@/lib/rateLimit';

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!verifySameOrigin(req)) return csrfErrorResponse();
  const { user, error } = await requireApiAuth();
  if (error) return error;

  const { id } = await context.params;
  if (!isUuid(id)) return jsonError('Invalid post ID', 400);

  const db = getDb();
  const post = db
    .prepare('SELECT id, user_id, media_id FROM posts WHERE id = ?')
    .get(id) as { id: string; user_id: string; media_id: string | null } | undefined;

  if (!post) return jsonError('Post not found', 404);
  if (post.user_id !== user.id) return jsonError('Forbidden', 403);

  let storedName: string | null = null;
  if (post.media_id) {
    const m = db.prepare('SELECT stored_name FROM media WHERE id = ? AND owner_id = ?').get(post.media_id, user.id) as
      | { stored_name: string }
      | undefined;
    storedName = m?.stored_name ?? null;
  }

  const tx = db.transaction(() => {
    db.prepare('DELETE FROM posts WHERE id = ? AND user_id = ?').run(id, user.id);
    if (post.media_id) db.prepare('DELETE FROM media WHERE id = ? AND owner_id = ?').run(post.media_id, user.id);
  });
  tx();

  if (storedName) deleteStoredFile(storedName);
  return NextResponse.json({ ok: true });
}
