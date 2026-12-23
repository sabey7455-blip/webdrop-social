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
  if (!isUuid(id)) return jsonError('Invalid conversation ID', 400);

  const db = getDb();
  const conv = db
    .prepare('SELECT id FROM conversations WHERE id = ? AND (user_a = ? OR user_b = ?)')
    .get(id, user.id, user.id);
  if (!conv) return jsonError('Conversation not found', 404);

  const mediaFiles = db
    .prepare('SELECT stored_name FROM media WHERE conversation_id = ?')
    .all(id) as Array<{ stored_name: string }>;

  const tx = db.transaction(() => {
    db.prepare('DELETE FROM media WHERE conversation_id = ?').run(id);
    db.prepare('DELETE FROM conversations WHERE id = ?').run(id);
  });
  tx();

  for (const f of mediaFiles) deleteStoredFile(f.stored_name);
  return NextResponse.json({ ok: true });
}
