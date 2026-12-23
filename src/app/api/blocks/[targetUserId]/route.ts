import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { requireApiAuth } from '@/lib/auth';
import { isUuid } from '@/lib/validation';
import { csrfErrorResponse, jsonError, verifySameOrigin } from '@/lib/rateLimit';

export async function DELETE(
  req: Request,
  context: { params: Promise<{ targetUserId: string }> }
) {
  if (!verifySameOrigin(req)) return csrfErrorResponse();
  const { user, error } = await requireApiAuth();
  if (error) return error;

  const { targetUserId } = await context.params;
  if (!isUuid(targetUserId)) return jsonError('Invalid user ID', 400);

  getDb().prepare('DELETE FROM blocks WHERE blocker_id = ? AND blocked_id = ?').run(user.id, targetUserId);
  return NextResponse.json({ ok: true });
}
