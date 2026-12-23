import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { requireAdminApiAuth } from '@/lib/auth';
import { logAdminAction } from '@/lib/admin';
import { adminReportUpdateSchema, isUuid } from '@/lib/validation';
import { csrfErrorResponse, jsonError, verifySameOrigin } from '@/lib/rateLimit';

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!verifySameOrigin(req)) return csrfErrorResponse();
  const { user: admin, error } = await requireAdminApiAuth();
  if (error) return error;

  const { id } = await context.params;
  if (!isUuid(id)) return jsonError('Invalid report ID', 400);

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return jsonError('Invalid JSON payload', 400);
  }

  const parsed = adminReportUpdateSchema.safeParse(raw);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message ?? 'Invalid report update', 400);
  }

  const db = getDb();
  const existing = db
    .prepare('SELECT id, admin_note FROM reports WHERE id = ?')
    .get(id) as { id: string; admin_note: string } | undefined;
  if (!existing) return jsonError('Report not found', 404);

  const { status } = parsed.data;
  const adminNote = parsed.data.adminNote !== undefined ? parsed.data.adminNote : existing.admin_note ?? '';
  const now = Date.now();

  if (status === 'open') {
    db.prepare(
      `UPDATE reports SET status = 'open', admin_note = ?, resolved_at = NULL, resolved_by = NULL WHERE id = ?`
    ).run(adminNote, id);
  } else {
    db.prepare(
      `UPDATE reports SET status = ?, admin_note = ?, resolved_at = ?, resolved_by = ? WHERE id = ?`
    ).run(status, adminNote, now, admin.id, id);
  }

  logAdminAction(admin.id, `report_${status}`, 'report', id, adminNote || `Marked report ${status}`);

  return NextResponse.json({
    ok: true,
    report: {
      id,
      status,
      adminNote,
      resolvedAt: status === 'open' ? null : now,
      resolvedBy: status === 'open' ? null : admin.id
    }
  });
}
