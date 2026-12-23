import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { requireApiAuth } from '@/lib/auth';
import { isUuid } from '@/lib/validation';
import { csrfErrorResponse, jsonError, verifySameOrigin } from '@/lib/rateLimit';

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string; commentId: string }> }
) {
  if (!verifySameOrigin(req)) return csrfErrorResponse();
  const { user, error } = await requireApiAuth();
  if (error) return error;

  const { id, commentId } = await context.params;
  if (!isUuid(id) || !isUuid(commentId)) return jsonError('Invalid ID', 400);

  const info = getDb()
    .prepare('DELETE FROM post_comments WHERE id = ? AND post_id = ? AND user_id = ?')
    .run(commentId, id, user.id);

  if (info.changes === 0) return jsonError('Comment not found or forbidden', 404);
  return NextResponse.json({ ok: true });
}
