import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { requireAdminApiAuth } from '@/lib/auth';
import { adminReportStatusFilterSchema } from '@/lib/validation';
import { csrfErrorResponse, jsonError, verifySameOrigin } from '@/lib/rateLimit';

export async function GET(req: Request) {
  if (!verifySameOrigin(req)) return csrfErrorResponse();
  const { error } = await requireAdminApiAuth();
  if (error) return error;

  const url = new URL(req.url);
  const parsed = adminReportStatusFilterSchema.safeParse(url.searchParams.get('status') ?? 'all');
  if (!parsed.success) return jsonError('Invalid status filter', 400);

  const statusFilter = parsed.data;
  const whereClause =
    statusFilter && statusFilter !== 'all' ? 'WHERE r.status = ?' : '';
  const params = statusFilter && statusFilter !== 'all' ? [statusFilter] : [];

  const rows = getDb()
    .prepare(
      `SELECT r.id, r.target_type, r.target_id, r.reason, r.details, r.status,
              r.admin_note, r.created_at,
              u.id AS reporter_id, u.username AS reporter_username, u.display_name AS reporter_display_name
       FROM reports r
       JOIN users u ON u.id = r.reporter_id
       ${whereClause}
       ORDER BY r.created_at DESC
       LIMIT 100`
    )
    .all(...params) as Array<{
      id: string;
      target_type: string;
      target_id: string;
      reason: string;
      details: string;
      status: string;
      admin_note: string;
      created_at: number;
      reporter_id: string;
      reporter_username: string;
      reporter_display_name: string;
    }>;

  return NextResponse.json({
    reports: rows.map((r) => ({
      id: r.id,
      targetType: r.target_type,
      targetId: r.target_id,
      reason: r.reason,
      details: r.details,
      status: r.status,
      adminNote: r.admin_note ?? '',
      createdAt: r.created_at,
      reporter: {
        id: r.reporter_id,
        username: r.reporter_username,
        displayName: r.reporter_display_name
      }
    }))
  });
}
