import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { requireAdminApiAuth } from '@/lib/auth';
import { csrfErrorResponse, verifySameOrigin } from '@/lib/rateLimit';

export async function GET(req: Request) {
  if (!verifySameOrigin(req)) return csrfErrorResponse();
  const { error } = await requireAdminApiAuth();
  if (error) return error;

  const db = getDb();

  const statsRow = db
    .prepare(
      `SELECT
        (SELECT COUNT(*) FROM users WHERE is_demo = 0) AS total_users,
        (SELECT COUNT(*) FROM users WHERE is_demo = 0 AND status = 'active') AS active_users,
        (SELECT COUNT(*) FROM users WHERE is_demo = 0 AND status = 'suspended') AS suspended_users,
        (SELECT COUNT(*) FROM users WHERE is_demo = 0 AND status = 'banned') AS banned_users,
        (SELECT COUNT(*) FROM posts) AS total_posts,
        (SELECT COUNT(*) FROM reports WHERE status = 'open') AS open_reports`
    )
    .get() as {
      total_users: number;
      active_users: number;
      suspended_users: number;
      banned_users: number;
      total_posts: number;
      open_reports: number;
    };

  const auditRows = db
    .prepare(
      `SELECT a.id, a.action, a.target_type, a.target_id, a.reason, a.created_at,
              u.username AS admin_username
       FROM admin_actions a
       LEFT JOIN users u ON u.id = a.admin_id
       ORDER BY a.created_at DESC
       LIMIT 60`
    )
    .all() as Array<{
      id: string;
      action: string;
      target_type: string;
      target_id: string;
      reason: string;
      created_at: number;
      admin_username: string | null;
    }>;

  return NextResponse.json({
    stats: {
      totalUsers: statsRow.total_users,
      activeUsers: statsRow.active_users,
      suspendedUsers: statsRow.suspended_users,
      bannedUsers: statsRow.banned_users,
      totalPosts: statsRow.total_posts,
      openReports: statsRow.open_reports
    },
    auditLog: auditRows.map((a) => ({
      id: a.id,
      action: a.action,
      targetType: a.target_type,
      targetId: a.target_id,
      reason: a.reason,
      createdAt: a.created_at,
      adminUsername: a.admin_username ?? 'admin'
    }))
  });
}
