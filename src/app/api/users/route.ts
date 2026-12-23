import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { requireApiAuth } from '@/lib/auth';
import { PUBLIC_USER_COLS, PublicUserRow, toPublicUser } from '@/lib/social';
import { userSearchQuerySchema } from '@/lib/validation';
import { checkRateLimit, jsonError, rateLimitResponse } from '@/lib/rateLimit';

export async function GET(req: Request) {
  const { user, error } = await requireApiAuth();
  if (error) return error;

  const rl = checkRateLimit(`search:${user.id}`, 60, 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  const url = new URL(req.url);
  const parsed = userSearchQuerySchema.safeParse({
    q: url.searchParams.get('q') ?? '',
    country: url.searchParams.get('country') ?? '',
    gender: url.searchParams.get('gender') ?? '',
    minAge: url.searchParams.get('minAge') ?? 13,
    maxAge: url.searchParams.get('maxAge') ?? 100,
    language: url.searchParams.get('language') ?? '',
    lookingFor: url.searchParams.get('lookingFor') ?? ''
  });

  if (!parsed.success) {
    return jsonError('Invalid search filters', 400);
  }

  const f = parsed.data;
  const minAge = Math.min(f.minAge, f.maxAge);
  const maxAge = Math.max(f.minAge, f.maxAge);

  const conditions: string[] = [
    'id != ?',
    'is_demo = 0',
    `status = 'active'`,
    'age >= ?',
    'age <= ?',
    `id NOT IN (SELECT blocked_id FROM blocks WHERE blocker_id = ?)`,
    `id NOT IN (SELECT blocker_id FROM blocks WHERE blocked_id = ?)`
  ];
  const params: Array<string | number> = [user.id, minAge, maxAge, user.id, user.id];

  if (f.country) {
    conditions.push('UPPER(country) = ?');
    params.push(f.country.toUpperCase());
  }
  if (f.gender) {
    conditions.push('gender = ?');
    params.push(f.gender);
  }
  if (f.lookingFor) {
    conditions.push('looking_for = ?');
    params.push(f.lookingFor);
  }
  if (f.language) {
    conditions.push('(LOWER(native_language) LIKE ? OR LOWER(learning_language) LIKE ?)');
    const langLike = `%${f.language.toLowerCase()}%`;
    params.push(langLike, langLike);
  }
  if (f.q) {
    conditions.push('(LOWER(display_name) LIKE ? OR LOWER(username) LIKE ? OR LOWER(bio) LIKE ? OR LOWER(city) LIKE ?)');
    const qLike = `%${f.q.toLowerCase()}%`;
    params.push(qLike, qLike, qLike, qLike);
  }

  const db = getDb();
  const rows = db
    .prepare(
      `SELECT ${PUBLIC_USER_COLS}
       FROM users
       WHERE ${conditions.join(' AND ')}
       ORDER BY last_active_at DESC
       LIMIT 60`
    )
    .all(...params) as PublicUserRow[];

  return NextResponse.json({
    users: rows.map(toPublicUser)
  });
}
