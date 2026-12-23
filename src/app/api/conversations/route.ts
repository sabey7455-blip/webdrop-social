import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { requireApiAuth } from '@/lib/auth';
import { decryptMessageText, generateId } from '@/lib/crypto';
import { canonicalPair, isBlockedBetween, PUBLIC_USER_COLS, PublicUserRow, toPublicUser } from '@/lib/social';
import { startConversationSchema } from '@/lib/validation';
import { csrfErrorResponse, jsonError, verifySameOrigin } from '@/lib/rateLimit';

export async function GET() {
  const { user, error } = await requireApiAuth();
  if (error) return error;

  const db = getDb();
  const convs = db
    .prepare(
      `SELECT c.id AS conv_id, c.last_message_at,
              u.${PUBLIC_USER_COLS.trim().replace(/,\s*/g, ', u.')},
              (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id AND m.sender_id != ? AND m.read_at IS NULL) AS unread_count
       FROM conversations c
       JOIN users u ON u.id = CASE WHEN c.user_a = ? THEN c.user_b ELSE c.user_a END
       WHERE c.user_a = ? OR c.user_b = ?
       ORDER BY c.last_message_at DESC`
    )
    .all(user.id, user.id, user.id, user.id) as Array<PublicUserRow & { conv_id: string; last_message_at: number; unread_count: number }>;

  const lastMsgStmt = db.prepare(
    `SELECT sender_id, ciphertext, iv, auth_tag, image_url, created_at
     FROM messages WHERE conversation_id = ? ORDER BY created_at DESC LIMIT 1`
  );

  const conversations = convs.map((c) => {
    const lm = lastMsgStmt.get(c.conv_id) as
      | { sender_id: string; ciphertext: string; iv: string; auth_tag: string; image_url: string | null; created_at: number }
      | undefined;
    let preview = 'Encrypted conversation ready';
    if (lm) {
      const text = lm.ciphertext ? decryptMessageText(lm.ciphertext, lm.iv, lm.auth_tag, c.conv_id) : '';
      preview = text || (lm.image_url ? 'Sent a photo' : '');
    }
    return {
      id: c.conv_id,
      lastMessageAt: c.last_message_at,
      unreadCount: c.unread_count,
      preview: preview.slice(0, 80),
      lastSenderIsMe: lm ? lm.sender_id === user.id : false,
      otherUser: toPublicUser(c)
    };
  });

  return NextResponse.json({ conversations });
}

export async function POST(req: Request) {
  if (!verifySameOrigin(req)) return csrfErrorResponse();
  const { user, error } = await requireApiAuth();
  if (error) return error;

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return jsonError('Invalid JSON payload', 400);
  }

  const parsed = startConversationSchema.safeParse(raw);
  if (!parsed.success) return jsonError('Invalid target user', 400);

  const { targetUserId } = parsed.data;
  if (targetUserId === user.id) return jsonError('Cannot message yourself', 400);

  const db = getDb();
  const target = db.prepare('SELECT id FROM users WHERE id = ?').get(targetUserId);
  if (!target) return jsonError('User not found', 404);
  if (isBlockedBetween(user.id, targetUserId)) return jsonError('Cannot message this user', 403);

  const [a, b] = canonicalPair(user.id, targetUserId);
  const existing = db
    .prepare('SELECT id FROM conversations WHERE user_a = ? AND user_b = ?')
    .get(a, b) as { id: string } | undefined;

  if (existing) {
    return NextResponse.json({ id: existing.id });
  }

  const id = generateId();
  const now = Date.now();
  db.prepare(
    'INSERT INTO conversations (id, user_a, user_b, created_at, last_message_at) VALUES (?, ?, ?, ?, ?)'
  ).run(id, a, b, now, now);

  return NextResponse.json({ id }, { status: 201 });
}
