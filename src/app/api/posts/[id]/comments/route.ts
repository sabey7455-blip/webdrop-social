import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { requireApiAuth } from '@/lib/auth';
import { generateId } from '@/lib/crypto';
import { createCommentSchema, isUuid } from '@/lib/validation';
import {
  checkRateLimit,
  csrfErrorResponse,
  jsonError,
  rateLimitResponse,
  verifySameOrigin
} from '@/lib/rateLimit';

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, error } = await requireApiAuth();
  if (error) return error;

  const { id } = await context.params;
  if (!isUuid(id)) return jsonError('Invalid post ID', 400);

  const rows = getDb()
    .prepare(
      `SELECT c.id, c.body, c.created_at, c.user_id,
              u.username, u.display_name, u.avatar_url, u.role
       FROM post_comments c
       JOIN users u ON u.id = c.user_id
       WHERE c.post_id = ?
         AND u.is_demo = 0
         AND u.status = 'active'
         AND c.user_id NOT IN (SELECT blocked_id FROM blocks WHERE blocker_id = ?)
         AND c.user_id NOT IN (SELECT blocker_id FROM blocks WHERE blocked_id = ?)
       ORDER BY c.created_at ASC
       LIMIT 100`
    )
    .all(id, user.id, user.id) as Array<{
      id: string;
      body: string;
      created_at: number;
      user_id: string;
      username: string;
      display_name: string;
      avatar_url: string | null;
      role: 'user' | 'admin';
    }>;

  return NextResponse.json({
    comments: rows.map((r) => ({
      id: r.id,
      body: r.body,
      createdAt: r.created_at,
      isOwner: r.user_id === user.id,
      author: {
        id: r.user_id,
        username: r.username,
        displayName: r.display_name,
        avatarUrl: r.avatar_url,
        role: r.role === 'admin' ? 'admin' : 'user'
      }
    }))
  });
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!verifySameOrigin(req)) return csrfErrorResponse();
  const { user, error } = await requireApiAuth();
  if (error) return error;

  const rl = checkRateLimit(`comment:${user.id}`, 30, 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  const { id } = await context.params;
  if (!isUuid(id)) return jsonError('Invalid post ID', 400);

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return jsonError('Invalid JSON payload', 400);
  }

  const parsed = createCommentSchema.safeParse(raw);
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? 'Invalid comment', 400);

  const db = getDb();
  const post = db.prepare('SELECT id FROM posts WHERE id = ?').get(id);
  if (!post) return jsonError('Post not found', 404);

  const commentId = generateId();
  const now = Date.now();
  db.prepare(
    'INSERT INTO post_comments (id, post_id, user_id, body, created_at) VALUES (?, ?, ?, ?, ?)'
  ).run(commentId, id, user.id, parsed.data.body, now);

  return NextResponse.json(
    {
      comment: {
        id: commentId,
        body: parsed.data.body,
        createdAt: now,
        isOwner: true,
        author: {
          id: user.id,
          username: user.username,
          displayName: user.displayName,
          avatarUrl: user.avatarUrl,
          role: user.role
        }
      }
    },
    { status: 201 }
  );
}
