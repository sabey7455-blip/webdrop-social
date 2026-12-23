import { EventEmitter } from 'node:events';

export interface RealtimeChatEvent {
  type: 'message:new' | 'message:delete';
  conversationId: string;
  message?: {
    id: string;
    senderId: string;
    text: string;
    imageUrl: string | null;
    createdAt: number;
    readAt: number | null;
  };
  messageId?: string;
}

declare global {
  var __webdropRealtime: EventEmitter | undefined;
}

function getBus(): EventEmitter {
  if (!global.__webdropRealtime) {
    const emitter = new EventEmitter();
    emitter.setMaxListeners(200);
    global.__webdropRealtime = emitter;
  }
  return global.__webdropRealtime;
}

export function emitChatEvent(event: RealtimeChatEvent) {
  getBus().emit(`conv:${event.conversationId}`, event);
}

export function subscribeChatEvents(
  conversationId: string,
  handler: (event: RealtimeChatEvent) => void
): () => void {
  const bus = getBus();
  const channel = `conv:${conversationId}`;
  bus.on(channel, handler);
  return () => {
    bus.off(channel, handler);
  };
}
