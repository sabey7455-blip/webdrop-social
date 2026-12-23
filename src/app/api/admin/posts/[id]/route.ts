import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { requireAdminApiAuth } from '@/lib/auth';
import { logAdminAction } from '@/lib/admin';
import { deleteStoredFile } from '@/lib/media';
import { isUuid } from '@/lib/validation';
import { csrfErrorResponse, jsonError, verifySameOrigin } from '@/lib/rateLimit';

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!verifySameOrigin(req)) return csrfErrorResponse();
  const { user: admin, error } = await requireAdminApiAuth();
  if (error) return error;

  const { id } = await context.params;
  if (!isUuid(id)) return jsonError('Invalid post ID', 400);

  const db = getDb();
  const post = db
    .prepare('SELECT id, user_id, media_id, caption FROM posts WHERE id = ?')
    .get(id) as { id: string; user_id: string; media_id: string | null; caption: string } | undefined;

  if (!post) return jsonError('Post not found', 404);

  let storedName: string | null = null;
  if (post.media_id) {
    const m = db
      .prepare('SELECT stored_name FROM media WHERE id = ?')
      .get(post.media_id) as { stored_name: string } | undefined;
    storedName = m?.stored_name ?? null;
  }

  const tx = db.transaction(() => {
    db.prepare('DELETE FROM posts WHERE id = ?').run(id);
    if (post.media_id) {
      db.prepare('DELETE FROM media WHERE id = ?').run(post.media_id);
    }
  });
  tx();

  if (storedName) deleteStoredFile(storedName);

  const reason = post.caption ? `Removed post: ${post.caption.slice(0, 80)}` : 'Removed post';
  logAdminAction(admin.id, 'delete_post', 'post', id, reason);

  return NextResponse.json({ ok: true });
}
