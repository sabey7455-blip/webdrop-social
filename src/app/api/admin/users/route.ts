import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { requireAdminApiAuth } from '@/lib/auth';
import { csrfErrorResponse, verifySameOrigin } from '@/lib/rateLimit';

export async function GET(req: Request) {
  if (!verifySameOrigin(req)) return csrfErrorResponse();
  const { error } = await requireAdminApiAuth();
  if (error) return error;

  const url = new URL(req.url);
  const q = (url.searchParams.get('q') ?? '').trim().toLowerCase().slice(0, 80);

  const conditions = ['u.is_demo = 0'];
  const params: string[] = [];

  if (q) {
    const like = `%${q}%`;
    conditions.push('(LOWER(u.username) LIKE ? OR LOWER(u.display_name) LIKE ? OR LOWER(u.email) LIKE ?)');
    params.push(like, like, like);
  }

  const rows = getDb()
    .prepare(
      `SELECT u.id, u.username, u.display_name, u.email, u.age, u.gender, u.country,
              u.role, u.status, u.suspended_until, u.ban_reason, u.created_at,
              (SELECT COUNT(*) FROM posts p WHERE p.user_id = u.id) AS post_count
       FROM users u
       WHERE ${conditions.join(' AND ')}
       ORDER BY u.created_at DESC
       LIMIT 100`
    )
    .all(...params) as Array<{
      id: string;
      username: string;
      display_name: string;
      email: string;
      age: number;
      gender: string;
      country: string;
      role: 'user' | 'admin';
      status: 'active' | 'suspended' | 'banned';
      suspended_until: number | null;
      ban_reason: string | null;
      post_count: number;
      created_at: number;
    }>;

  return NextResponse.json({
    users: rows.map((u) => ({
      id: u.id,
      username: u.username,
      displayName: u.display_name,
      email: u.email,
      age: u.age,
      gender: u.gender,
      country: u.country,
      role: u.role,
      status: u.status,
      suspendedUntil: u.suspended_until,
      banReason: u.ban_reason,
      postCount: u.post_count,
      createdAt: u.created_at
    }))
  });
}
