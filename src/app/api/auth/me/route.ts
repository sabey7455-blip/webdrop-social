import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { getDb } from '@/lib/db';

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ user: null, unreadMessages: 0, pendingRequests: 0 });
  }
  const db = getDb();
  const unreadRow = db
    .prepare(
      `SELECT COUNT(*) AS c
       FROM messages m
       JOIN conversations c ON c.id = m.conversation_id
       WHERE (c.user_a = ? OR c.user_b = ?)
         AND m.sender_id != ?
         AND m.read_at IS NULL`
    )
    .get(user.id, user.id, user.id) as { c: number };

  const pendingRow = db
    .prepare(`SELECT COUNT(*) AS c FROM connections WHERE recipient_id = ? AND status = 'pending'`)
    .get(user.id) as { c: number };

  return NextResponse.json({
    user,
    unreadMessages: unreadRow.c,
    pendingRequests: pendingRow.c
  });
}
