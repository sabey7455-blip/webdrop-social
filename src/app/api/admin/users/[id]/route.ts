import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { requireAdminApiAuth } from '@/lib/auth';
import { logAdminAction } from '@/lib/admin';
import { deleteStoredFile } from '@/lib/media';
import { adminUserActionSchema, isUuid } from '@/lib/validation';
import { csrfErrorResponse, jsonError, verifySameOrigin } from '@/lib/rateLimit';

const DAY_MS = 24 * 60 * 60 * 1000;

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!verifySameOrigin(req)) return csrfErrorResponse();
  const { user: admin, error } = await requireAdminApiAuth();
  if (error) return error;

  const { id } = await context.params;
  if (!isUuid(id)) return jsonError('Invalid user ID', 400);
  if (id === admin.id) return jsonError('You cannot moderate your own admin account.', 400);

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return jsonError('Invalid JSON payload', 400);
  }

  const parsed = adminUserActionSchema.safeParse(raw);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message ?? 'Invalid moderation action', 400);
  }

  const db = getDb();
  const target = db
    .prepare('SELECT id, username, role, status FROM users WHERE id = ? AND is_demo = 0')
    .get(id) as { id: string; username: string; role: 'user' | 'admin'; status: string } | undefined;

  if (!target) return jsonError('User not found', 404);

  const { action, reason } = parsed.data;
  const now = Date.now();

  if (action === 'suspend') {
    const days = parsed.data.days ?? 7;
    const suspendedUntil = now + days * DAY_MS;
    const tx = db.transaction(() => {
      db.prepare(
        `UPDATE users SET status = 'suspended', suspended_until = ?, ban_reason = ? WHERE id = ?`
      ).run(suspendedUntil, reason || null, id);
      db.prepare('DELETE FROM sessions WHERE user_id = ?').run(id);
    });
    tx();
    logAdminAction(admin.id, `suspend_user_${days}d`, 'user', id, reason || `Suspended for ${days} day(s)`);
    return NextResponse.json({
      ok: true,
      user: {
        id,
        status: 'suspended',
        suspendedUntil,
        banReason: reason || null
      }
    });
  }

  if (action === 'ban') {
    const tx = db.transaction(() => {
      db.prepare(
        `UPDATE users SET status = 'banned', suspended_until = NULL, ban_reason = ? WHERE id = ?`
      ).run(reason || null, id);
      db.prepare('DELETE FROM sessions WHERE user_id = ?').run(id);
    });
    tx();
    logAdminAction(admin.id, 'ban_user', 'user', id, reason || 'Permanently banned');
    return NextResponse.json({
      ok: true,
      user: {
        id,
        status: 'banned',
        suspendedUntil: null,
        banReason: reason || null
      }
    });
  }

  // activate
  db.prepare(
    `UPDATE users SET status = 'active', suspended_until = NULL, ban_reason = NULL WHERE id = ?`
  ).run(id);
  logAdminAction(admin.id, 'activate_user', 'user', id, reason || 'Reactivated account');
  return NextResponse.json({
    ok: true,
    user: {
      id,
      status: 'active',
      suspendedUntil: null,
      banReason: null
    }
  });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!verifySameOrigin(req)) return csrfErrorResponse();
  const { user: admin, error } = await requireAdminApiAuth();
  if (error) return error;

  const { id } = await context.params;
  if (!isUuid(id)) return jsonError('Invalid user ID', 400);
  if (id === admin.id) return jsonError('You cannot delete your own admin account.', 400);

  const db = getDb();
  const target = db
    .prepare('SELECT id, username FROM users WHERE id = ? AND is_demo = 0')
    .get(id) as { id: string; username: string } | undefined;
  if (!target) return jsonError('User not found', 404);

  const files = db
    .prepare(
      `SELECT DISTINCT m.stored_name
       FROM media m
       LEFT JOIN conversations c ON c.id = m.conversation_id
       WHERE m.owner_id = ? OR c.user_a = ? OR c.user_b = ?`
    )
    .all(id, id, id) as Array<{ stored_name: string }>;

  const tx = db.transaction(() => {
    db.prepare(
      `DELETE FROM media WHERE conversation_id IN (SELECT id FROM conversations WHERE user_a = ? OR user_b = ?)`
    ).run(id, id);
    db.prepare('DELETE FROM users WHERE id = ?').run(id);
  });
  tx();

  for (const f of files) deleteStoredFile(f.stored_name);

  logAdminAction(admin.id, 'delete_user', 'user', id, `Deleted @${target.username}`);
  return NextResponse.json({ ok: true });
}
