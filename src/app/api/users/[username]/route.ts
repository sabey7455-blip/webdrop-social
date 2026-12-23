import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { requireApiAuth } from '@/lib/auth';
import {
  getConnectionStateBetween,
  isBlockedBetween,
  PUBLIC_USER_COLS,
  PublicUserRow,
  toPublicUser
} from '@/lib/social';
import { jsonError } from '@/lib/rateLimit';

export async function GET(
  _req: Request,
  context: { params: Promise<{ username: string }> }
) {
  const { user, error } = await requireApiAuth();
  if (error) return error;

  const { username } = await context.params;
  const clean = username.trim().toLowerCase().replace(/^@/, '');
  if (!/^[a-z0-9_]{3,24}$/.test(clean)) {
    return jsonError('Invalid username', 400);
  }

  const db = getDb();
  const row = db
    .prepare(`SELECT ${PUBLIC_USER_COLS} FROM users WHERE username = ? AND is_demo = 0 AND status = 'active'`)
    .get(clean) as PublicUserRow | undefined;

  if (!row) return jsonError('User not found', 404);
  if (row.id !== user.id && isBlockedBetween(user.id, row.id)) {
    return jsonError('This profile is unavailable.', 403);
  }

  const posts = db
    .prepare(
      `SELECT p.id, p.image_url, p.caption, p.location, p.filter, p.created_at,
              (SELECT COUNT(*) FROM post_likes pl WHERE pl.post_id = p.id) AS like_count,
              (SELECT COUNT(*) FROM post_comments pc WHERE pc.post_id = p.id) AS comment_count
       FROM posts p
       WHERE p.user_id = ?
       ORDER BY p.created_at DESC`
    )
    .all(row.id) as Array<{
      id: string;
      image_url: string;
      caption: string;
      location: string;
      filter: string;
      created_at: number;
      like_count: number;
      comment_count: number;
    }>;

  const friendCount = (
    db
      .prepare(
        `SELECT COUNT(*) AS c FROM connections
         WHERE kind = 'friend' AND status = 'accepted'
           AND (requester_id = ? OR recipient_id = ?)`
      )
      .get(row.id, row.id) as { c: number }
  ).c;

  const relation = row.id === user.id ? null : getConnectionStateBetween(user.id, row.id);

  return NextResponse.json({
    profile: toPublicUser(row),
    isSelf: row.id === user.id,
    friendCount,
    relation,
    posts: posts.map((p) => ({
      id: p.id,
      imageUrl: p.image_url,
      caption: p.caption,
      location: p.location,
      filter: p.filter,
      createdAt: p.created_at,
      likeCount: p.like_count,
      commentCount: p.comment_count
    }))
  });
}
