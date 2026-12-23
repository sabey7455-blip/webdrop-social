import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { clearSessionCookie, getSessionUser } from '@/lib/auth';
import { csrfErrorResponse, verifySameOrigin } from '@/lib/rateLimit';

export async function POST(req: Request) {
  if (!verifySameOrigin(req)) return csrfErrorResponse();

  const user = await getSessionUser();
  if (user) {
    getDb().prepare('DELETE FROM sessions WHERE id = ?').run(user.sessionId);
  }
  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res);
  return res;
}
