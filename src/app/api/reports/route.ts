import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { requireApiAuth } from '@/lib/auth';
import { generateId } from '@/lib/crypto';
import { reportSchema } from '@/lib/validation';
import {
  checkRateLimit,
  csrfErrorResponse,
  jsonError,
  rateLimitResponse,
  verifySameOrigin
} from '@/lib/rateLimit';

export async function GET() {
  const { user, error } = await requireApiAuth();
  if (error) return error;

  const rows = getDb()
    .prepare(
      `SELECT id, target_type, target_id, reason, details, status, created_at
       FROM reports WHERE reporter_id = ? ORDER BY created_at DESC LIMIT 30`
    )
    .all(user.id) as Array<{
      id: string;
      target_type: string;
      target_id: string;
      reason: string;
      details: string;
      status: string;
      created_at: number;
    }>;

  return NextResponse.json({
    reports: rows.map((r) => ({
      id: r.id,
      targetType: r.target_type,
      targetId: r.target_id,
      reason: r.reason,
      details: r.details,
      status: r.status,
      createdAt: r.created_at
    }))
  });
}

export async function POST(req: Request) {
  if (!verifySameOrigin(req)) return csrfErrorResponse();
  const { user, error } = await requireApiAuth();
  if (error) return error;

  const rl = checkRateLimit(`report:${user.id}`, 10, 15 * 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return jsonError('Invalid JSON payload', 400);
  }

  const parsed = reportSchema.safeParse(raw);
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? 'Invalid report', 400);

  const id = generateId();
  getDb()
    .prepare(
      `INSERT INTO reports (id, reporter_id, target_type, target_id, reason, details, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 'open', ?)`
    )
    .run(id, user.id, parsed.data.targetType, parsed.data.targetId, parsed.data.reason, parsed.data.details, Date.now());

  return NextResponse.json({ id, status: 'open' }, { status: 201 });
}
