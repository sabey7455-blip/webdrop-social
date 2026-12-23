import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { requireAdminApiAuth } from '@/lib/auth';
import { csrfErrorResponse, verifySameOrigin } from '@/lib/rateLimit';

export async function GET(req: Request) {
  if (!verifySameOrigin(req)) return csrfErrorResponse();
  const { error } = await requireAdminApiAuth();
  if (error) return error;

  const rows = getDb()
    .prepare(
      `SELECT p.id, p.image_url, p.caption, p.location, p.filter, p.created_at,
              u.id AS author_id, u.username, u.display_name, u.avatar_url, u.role,
              (SELECT COUNT(*) FROM post_likes pl WHERE pl.post_id = p.id) AS like_count,
              (SELECT COUNT(*) FROM post_comments pc WHERE pc.post_id = p.id) AS comment_count
       FROM posts p
       JOIN users u ON u.id = p.user_id
       WHERE u.is_demo = 0
       ORDER BY p.created_at DESC
       LIMIT 100`
    )
    .all() as Array<{
      id: string;
      image_url: string;
      caption: string;
      location: string;
      filter: string;
      created_at: number;
      author_id: string;
      username: string;
      display_name: string;
      avatar_url: string | null;
      role: 'user' | 'admin';
      like_count: number;
      comment_count: number;
    }>;

  return NextResponse.json({
    posts: rows.map((r) => ({
      id: r.id,
      imageUrl: r.image_url,
      caption: r.caption,
      location: r.location,
      filter: r.filter,
      createdAt: r.created_at,
      likeCount: r.like_count,
      commentCount: r.comment_count,
      author: {
        id: r.author_id,
        username: r.username,
        displayName: r.display_name,
        avatarUrl: r.avatar_url,
        role: r.role === 'admin' ? 'admin' : 'user'
      }
    }))
  });
}
