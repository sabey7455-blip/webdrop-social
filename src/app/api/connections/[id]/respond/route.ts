import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { requireApiAuth } from '@/lib/auth';
import { connectionRespondSchema, isUuid } from '@/lib/validation';
import { csrfErrorResponse, jsonError, verifySameOrigin } from '@/lib/rateLimit';

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!verifySameOrigin(req)) return csrfErrorResponse();
  const { user, error } = await requireApiAuth();
  if (error) return error;

  const { id } = await context.params;
  if (!isUuid(id)) return jsonError('Invalid connection ID', 400);

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return jsonError('Invalid JSON payload', 400);
  }

  const parsed = connectionRespondSchema.safeParse(raw);
  if (!parsed.success) return jsonError('Invalid action', 400);

  const db = getDb();
  const conn = db
    .prepare('SELECT id, requester_id, recipient_id, kind, status FROM connections WHERE id = ?')
    .get(id) as
    | {
        id: string;
        requester_id: string;
        recipient_id: string;
        kind: 'friend';
        status: 'pending' | 'accepted';
      }
    | undefined;

  if (!conn) return jsonError('Request not found', 404);
  if (conn.status !== 'pending') return jsonError('Request is no longer pending', 400);

  const { action } = parsed.data;
  if (action === 'cancel') {
    if (conn.requester_id !== user.id) return jsonError('Only the sender can cancel this request', 403);
    db.prepare('DELETE FROM connections WHERE id = ?').run(id);
    return NextResponse.json({ ok: true, status: 'cancelled' });
  }

  // Only the recipient can accept or decline!
  if (conn.recipient_id !== user.id) {
    return jsonError('Only the recipient can accept or decline this request', 403);
  }

  if (action === 'decline') {
    db.prepare('DELETE FROM connections WHERE id = ?').run(id);
    return NextResponse.json({ ok: true, status: 'declined' });
  }

  db.prepare(`UPDATE connections SET status = 'accepted', updated_at = ? WHERE id = ?`).run(Date.now(), id);
  return NextResponse.json({ ok: true, status: 'accepted', kind: conn.kind });
}
