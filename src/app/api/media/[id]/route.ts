import fs from 'node:fs';
import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';
import { resolveSafeUploadPath } from '@/lib/media';
import { isUuid } from '@/lib/validation';

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!isUuid(id)) {
    return NextResponse.json({ error: 'Invalid media ID' }, { status: 400 });
  }

  const db = getDb();
  const media = db
    .prepare('SELECT id, owner_id, stored_name, mime_type, scope, conversation_id FROM media WHERE id = ?')
    .get(id) as
    | {
        id: string;
        owner_id: string;
        stored_name: string;
        mime_type: string;
        scope: 'avatar' | 'post' | 'chat';
        conversation_id: string | null;
      }
    | undefined;

  if (!media) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  // Private chat images strictly require authenticated membership in that conversation
  if (media.scope === 'chat') {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    const member = db
      .prepare('SELECT id FROM conversations WHERE id = ? AND (user_a = ? OR user_b = ?)')
      .get(media.conversation_id, user.id, user.id);
    if (!member && media.owner_id !== user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
  }

  try {
    const filePath = resolveSafeUploadPath(media.stored_name);
    if (!fs.existsSync(filePath)) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    const bytes = fs.readFileSync(filePath);
    return new NextResponse(bytes, {
      status: 200,
      headers: {
        'Content-Type': media.mime_type,
        'Content-Length': String(bytes.length),
        'X-Content-Type-Options': 'nosniff',
        'Content-Disposition': 'inline',
        'Cache-Control': media.scope === 'chat' ? 'private, max-age=3600' : 'public, max-age=86400'
      }
    });
  } catch {
    return NextResponse.json({ error: 'Invalid media file' }, { status: 500 });
  }
}
