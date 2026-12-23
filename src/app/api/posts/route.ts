import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { requireApiAuth } from '@/lib/auth';
import { generateId } from '@/lib/crypto';
import { createPostSchema } from '@/lib/validation';
import {
  checkRateLimit,
  csrfErrorResponse,
  jsonError,
  rateLimitResponse,
  verifySameOrigin
} from '@/lib/rateLimit';

export async function GET(req: Request) {
  const { user, error } = await requireApiAuth();
  if (error) return error;

  const url = new URL(req.url);
  const filterAuthor = url.searchParams.get('author')?.trim().toLowerCase() ?? '';
  const db = getDb();

  const params: Array<string> = [user.id, user.id, user.id];
  let authorClause = '';
  if (filterAuthor && /^[a-z0-9_]{3,24}$/.test(filterAuthor)) {
    authorClause = 'AND u.username = ?';
    params.push(filterAuthor);
  }

  const rows = db
    .prepare(
      `SELECT
        p.id, p.user_id, p.image_url, p.caption, p.location, p.filter, p.created_at,
        u.username, u.display_name, u.avatar_url, u.country, u.role,
        (SELECT COUNT(*) FROM post_likes pl WHERE pl.post_id = p.id) AS like_count,
        (SELECT COUNT(*) FROM post_comments pc WHERE pc.post_id = p.id) AS comment_count,
        EXISTS(SELECT 1 FROM post_likes pl2 WHERE pl2.post_id = p.id AND pl2.user_id = ?) AS liked_by_me
      FROM posts p
      JOIN users u ON u.id = p.user_id
      WHERE u.is_demo = 0
        AND u.status = 'active'
        AND p.user_id NOT IN (SELECT blocked_id FROM blocks WHERE blocker_id = ?)
        AND p.user_id NOT IN (SELECT blocker_id FROM blocks WHERE blocked_id = ?)
        ${authorClause}
      ORDER BY p.created_at DESC
      LIMIT 40`
    )
    .all(...params) as Array<{
      id: string;
      user_id: string;
      image_url: string;
      caption: string;
      location: string;
      filter: string;
      created_at: number;
      username: string;
      display_name: string;
      avatar_url: string | null;
      country: string;
      role: 'user' | 'admin';
      like_count: number;
      comment_count: number;
      liked_by_me: number;
    }>;

  return NextResponse.json({
    posts: rows.map((r) => ({
      id: r.id,
      userId: r.user_id,
      imageUrl: r.image_url,
      caption: r.caption,
      location: r.location,
      filter: r.filter,
      createdAt: r.created_at,
      likeCount: r.like_count,
      commentCount: r.comment_count,
      likedByMe: r.liked_by_me === 1,
      isOwner: r.user_id === user.id,
      author: {
        id: r.user_id,
        username: r.username,
        displayName: r.display_name,
        avatarUrl: r.avatar_url,
        country: r.country,
        role: r.role === 'admin' ? 'admin' : 'user'
      }
    }))
  });
}

export async function POST(req: Request) {
  if (!verifySameOrigin(req)) return csrfErrorResponse();
  const { user, error } = await requireApiAuth();
  if (error) return error;

  const rl = checkRateLimit(`post:${user.id}`, 15, 10 * 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return jsonError('Invalid JSON payload', 400);
  }

  const parsed = createPostSchema.safeParse(raw);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message ?? 'Invalid post data', 400);
  }

  const d = parsed.data;
  const db = getDb();
  const media = db
    .prepare(`SELECT id FROM media WHERE id = ? AND owner_id = ? AND scope = 'post'`)
    .get(d.mediaId, user.id) as { id: string } | undefined;
  if (!media) return jsonError('Uploaded image not found or unauthorized.', 400);

  const postId = generateId();
  const imageUrl = `/api/media/${media.id}`;
  const now = Date.now();

  db.prepare(
    `INSERT INTO posts (id, user_id, media_id, image_url, caption, location, filter, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(postId, user.id, media.id, imageUrl, d.caption, d.location, d.filter, now);

  return NextResponse.json(
    {
      post: {
        id: postId,
        userId: user.id,
        imageUrl,
        caption: d.caption,
        location: d.location,
        filter: d.filter,
        createdAt: now,
        likeCount: 0,
        commentCount: 0,
        likedByMe: false,
        isOwner: true,
        author: {
          id: user.id,
          username: user.username,
          displayName: user.displayName,
          avatarUrl: user.avatarUrl,
          country: user.country,
          role: user.role
        }
      }
    },
    { status: 201 }
  );
}
