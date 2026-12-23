import { getDb } from './db';
import { generateId } from './crypto';

export function logAdminAction(
  adminId: string,
  action: string,
  targetType: 'user' | 'post' | 'report',
  targetId: string,
  reason = ''
): void {
  getDb()
    .prepare(
      `INSERT INTO admin_actions (id, admin_id, action, target_type, target_id, reason, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(generateId(), adminId, action, targetType, targetId, reason.slice(0, 400), Date.now());
}
