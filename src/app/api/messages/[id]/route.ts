import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { requireApiAuth } from '@/lib/auth';
import { deleteStoredFile } from '@/lib/media';
import { emitChatEvent } from '@/lib/realtime';
import { isUuid } from '@/lib/validation';
import { csrfErrorResponse, jsonError, verifySameOrigin } from '@/lib/rateLimit';

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!verifySameOrigin(req)) return csrfErrorResponse();
  const { user, error } = await requireApiAuth();
  if (error) return error;

  const { id } = await context.params;
  if (!isUuid(id)) return jsonError('Invalid message ID', 400);

  const db = getDb();
  const msg = db
    .prepare('SELECT id, conversation_id, sender_id, media_id FROM messages WHERE id = ?')
    .get(id) as { id: string; conversation_id: string; sender_id: string; media_id: string | null } | undefined;

  if (!msg) return jsonError('Message not found', 404);
  if (msg.sender_id !== user.id) return jsonError('You can only delete your own messages.', 403);

  let storedName: string | null = null;
  if (msg.media_id) {
    const m = db.prepare('SELECT stored_name FROM media WHERE id = ? AND owner_id = ?').get(msg.media_id, user.id) as
      | { stored_name: string }
      | undefined;
    storedName = m?.stored_name ?? null;
  }

  const tx = db.transaction(() => {
    db.prepare('DELETE FROM messages WHERE id = ? AND sender_id = ?').run(id, user.id);
    if (msg.media_id) db.prepare('DELETE FROM media WHERE id = ? AND owner_id = ?').run(msg.media_id, user.id);
  });
  tx();

  if (storedName) deleteStoredFile(storedName);
  emitChatEvent({ type: 'message:delete', conversationId: msg.conversation_id, messageId: id });
  return NextResponse.json({ ok: true });
}
