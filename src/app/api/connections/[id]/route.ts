import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { requireApiAuth } from '@/lib/auth';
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
  if (!isUuid(id)) return jsonError('Invalid connection ID', 400);

  const info = getDb()
    .prepare('DELETE FROM connections WHERE id = ? AND (requester_id = ? OR recipient_id = ?)')
    .run(id, user.id, user.id);

  if (info.changes === 0) return jsonError('Connection not found', 404);
  return NextResponse.json({ ok: true });
}
