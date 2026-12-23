import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { requireApiAuth } from '@/lib/auth';
import { csrfErrorResponse, verifySameOrigin } from '@/lib/rateLimit';

export async function GET() {
  const { user, error } = await requireApiAuth();
  if (error) return error;

  const db = getDb();
  const rows = db
    .prepare(
      `SELECT id, user_agent, remember_me, expires_at, created_at
       FROM sessions
       WHERE user_id = ? AND expires_at > ?
       ORDER BY created_at DESC`
    )
    .all(user.id, Date.now()) as Array<{
      id: string;
      user_agent: string;
      remember_me: number;
      expires_at: number;
      created_at: number;
    }>;

  return NextResponse.json({
    sessions: rows.map((r) => ({
      id: r.id,
      userAgent: r.user_agent || 'Unknown device',
      rememberMe: r.remember_me === 1,
      expiresAt: r.expires_at,
      createdAt: r.created_at,
      isCurrent: r.id === user.sessionId
    }))
  });
}

export async function DELETE(req: Request) {
  if (!verifySameOrigin(req)) return csrfErrorResponse();
  const { user, error } = await requireApiAuth();
  if (error) return error;

  const info = getDb()
    .prepare('DELETE FROM sessions WHERE user_id = ? AND id != ?')
    .run(user.id, user.sessionId);

  return NextResponse.json({ ok: true, revoked: info.changes });
}
