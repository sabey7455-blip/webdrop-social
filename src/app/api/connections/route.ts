import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { requireApiAuth } from '@/lib/auth';
import { PUBLIC_USER_COLS, PublicUserRow, toPublicUser } from '@/lib/social';

export async function GET() {
  const { user, error } = await requireApiAuth();
  if (error) return error;

  const db = getDb();

  const connRows = db
    .prepare(
      `SELECT c.id AS conn_id, c.requester_id, c.recipient_id, c.kind, c.status, c.updated_at,
              u.id, u.username, u.display_name, u.age, u.gender, u.country, u.city,
              u.native_language, u.learning_language, u.looking_for, u.bio,
              u.interests_json, u.avatar_url, u.role, u.created_at, u.last_active_at
       FROM connections c
       JOIN users u ON u.id = CASE WHEN c.requester_id = ? THEN c.recipient_id ELSE c.requester_id END
       WHERE c.kind = 'friend' AND (c.requester_id = ? OR c.recipient_id = ?)
       ORDER BY c.updated_at DESC`
    )
    .all(user.id, user.id, user.id) as Array<
    PublicUserRow & {
      conn_id: string;
      requester_id: string;
      recipient_id: string;
      kind: 'friend';
      status: 'pending' | 'accepted';
      updated_at: number;
    }
  >;

  const friends = [];
  const incoming = [];
  const sent = [];

  for (const r of connRows) {
    const item = {
      connectionId: r.conn_id,
      kind: r.kind,
      status: r.status,
      updatedAt: r.updated_at,
      user: toPublicUser(r)
    };
    if (r.status === 'accepted') {
      friends.push(item);
    } else if (r.recipient_id === user.id) {
      incoming.push(item);
    } else {
      sent.push(item);
    }
  }

  const blockedRows = db
    .prepare(
      `SELECT u.${PUBLIC_USER_COLS.trim().replace(/,\s*/g, ', u.')}
       FROM blocks b
       JOIN users u ON u.id = b.blocked_id
       WHERE b.blocker_id = ?
       ORDER BY b.created_at DESC`
    )
    .all(user.id) as PublicUserRow[];

  return NextResponse.json({
    friends,
    incoming,
    sent,
    blocked: blockedRows.map(toPublicUser)
  });
}
