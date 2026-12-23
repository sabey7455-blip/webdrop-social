import { getDb } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';
import { isUuid } from '@/lib/validation';
import { subscribeChatEvents } from '@/lib/realtime';

export const dynamic = 'force-dynamic';

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return new Response('Unauthorized', { status: 401 });
  }

  const { id } = await context.params;
  if (!isUuid(id)) {
    return new Response('Invalid conversation ID', { status: 400 });
  }

  const conv = getDb()
    .prepare('SELECT id FROM conversations WHERE id = ? AND (user_a = ? OR user_b = ?)')
    .get(id, user.id, user.id);
  if (!conv) {
    return new Response('Not found', { status: 404 });
  }

  const encoder = new TextEncoder();
  let cleanup = () => {};

  const stream = new ReadableStream({
    start(controller) {
      const send = (payload: unknown) => {
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
        } catch {
          // Stream closed
        }
      };

      send({ type: 'connected', conversationId: id });

      const unsub = subscribeChatEvents(id, (ev) => {
        if (ev.type === 'message:new' && ev.message) {
          send({
            type: 'message:new',
            message: {
              ...ev.message,
              isMe: ev.message.senderId === user.id
            }
          });
        } else if (ev.type === 'message:delete' && ev.messageId) {
          send({ type: 'message:delete', messageId: ev.messageId });
        }
      });

      const keepAlive = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(': ping\n\n'));
        } catch {
          cleanup();
        }
      }, 20_000);

      cleanup = () => {
        clearInterval(keepAlive);
        unsub();
        try {
          controller.close();
        } catch {
          // Already closed
        }
      };

      req.signal.addEventListener('abort', cleanup);
    },
    cancel() {
      cleanup();
    }
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no'
    }
  });
}
