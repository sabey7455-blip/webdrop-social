import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { requireApiAuth } from '@/lib/auth';
import { decryptMessageText, encryptMessageText, generateId } from '@/lib/crypto';
import { isBlockedBetween } from '@/lib/social';
import { emitChatEvent } from '@/lib/realtime';
import { isUuid, sendMessageSchema } from '@/lib/validation';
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
  if (!isUuid(id)) return jsonError('Invalid conversation ID', 400);

  const db = getDb();
  const conv = db
    .prepare('SELECT id, user_a, user_b FROM conversations WHERE id = ? AND (user_a = ? OR user_b = ?)')
    .get(id, user.id, user.id) as { id: string; user_a: string; user_b: string } | undefined;

  if (!conv) return jsonError('Conversation not found', 404);

  // Mark incoming messages as read
  db.prepare(
    'UPDATE messages SET read_at = ? WHERE conversation_id = ? AND sender_id != ? AND read_at IS NULL'
  ).run(Date.now(), id, user.id);

  const rows = db
    .prepare(
      `SELECT id, sender_id, ciphertext, iv, auth_tag, image_url, created_at, read_at
       FROM messages
       WHERE conversation_id = ?
       ORDER BY created_at ASC
       LIMIT 200`
    )
    .all(id) as Array<{
      id: string;
      sender_id: string;
      ciphertext: string;
      iv: string;
      auth_tag: string;
      image_url: string | null;
      created_at: number;
      read_at: number | null;
    }>;

  const messages = rows.map((r) => ({
    id: r.id,
    senderId: r.sender_id,
    isMe: r.sender_id === user.id,
    text: r.ciphertext ? decryptMessageText(r.ciphertext, r.iv, r.auth_tag, id) : '',
    imageUrl: r.image_url,
    createdAt: r.created_at,
    readAt: r.read_at
  }));

  return NextResponse.json({ messages });
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!verifySameOrigin(req)) return csrfErrorResponse();
  const { user, error } = await requireApiAuth();
  if (error) return error;

  const rl = checkRateLimit(`msg:${user.id}`, 45, 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  const { id } = await context.params;
  if (!isUuid(id)) return jsonError('Invalid conversation ID', 400);

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return jsonError('Invalid JSON payload', 400);
  }

  const parsed = sendMessageSchema.safeParse(raw);
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? 'Invalid message', 400);

  const db = getDb();
  const conv = db
    .prepare('SELECT id, user_a, user_b FROM conversations WHERE id = ? AND (user_a = ? OR user_b = ?)')
    .get(id, user.id, user.id) as { id: string; user_a: string; user_b: string } | undefined;
  if (!conv) return jsonError('Conversation not found', 404);

  const otherId = conv.user_a === user.id ? conv.user_b : conv.user_a;
  if (isBlockedBetween(user.id, otherId)) return jsonError('Messaging is unavailable with this user.', 403);

  let mediaId: string | null = null;
  let imageUrl: string | null = null;
  if (parsed.data.mediaId) {
    const media = db
      .prepare(
        `SELECT id FROM media WHERE id = ? AND owner_id = ? AND scope = 'chat' AND conversation_id = ?`
      )
      .get(parsed.data.mediaId, user.id, id) as { id: string } | undefined;
    if (!media) return jsonError('Uploaded image does not belong to this chat.', 400);
    mediaId = media.id;
    imageUrl = `/api/media/${media.id}`;
  }

  const text = parsed.data.text;
  const enc = text ? encryptMessageText(text, id) : { ciphertext: '', iv: '', authTag: '' };
  const msgId = generateId();
  const now = Date.now();

  const tx = db.transaction(() => {
    db.prepare(
      `INSERT INTO messages (id, conversation_id, sender_id, ciphertext, iv, auth_tag, media_id, image_url, created_at, read_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`
    ).run(msgId, id, user.id, enc.ciphertext, enc.iv, enc.authTag, mediaId, imageUrl, now);
    db.prepare('UPDATE conversations SET last_message_at = ? WHERE id = ?').run(now, id);
  });
  tx();

  const messagePayload = {
    id: msgId,
    senderId: user.id,
    text,
    imageUrl,
    createdAt: now,
    readAt: null
  };

  emitChatEvent({
    type: 'message:new',
    conversationId: id,
    message: messagePayload
  });

  return NextResponse.json(
    {
      message: {
        ...messagePayload,
        isMe: true
      }
    },
    { status: 201 }
  );
}
