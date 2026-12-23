import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { requireApiAuth } from '@/lib/auth';
import { generateId } from '@/lib/crypto';
import { detectImageMagicBytes, MAX_IMAGE_BYTES, saveUploadedImage } from '@/lib/media';
import { isUuid } from '@/lib/validation';
import {
  checkRateLimit,
  csrfErrorResponse,
  jsonError,
  rateLimitResponse,
  verifySameOrigin
} from '@/lib/rateLimit';

export async function POST(req: Request) {
  if (!verifySameOrigin(req)) return csrfErrorResponse();
  const { user, error } = await requireApiAuth();
  if (error) return error;

  const rl = checkRateLimit(`upload:${user.id}`, 20, 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return jsonError('Invalid multipart form data', 400);
  }

  const scope = String(formData.get('scope') ?? 'post');
  if (scope !== 'avatar' && scope !== 'post' && scope !== 'chat') {
    return jsonError('Invalid upload scope', 400);
  }

  let conversationId: string | null = null;
  if (scope === 'chat') {
    const rawConv = String(formData.get('conversationId') ?? '');
    if (!isUuid(rawConv)) return jsonError('Valid conversationId required for chat upload', 400);
    const conv = getDb()
      .prepare('SELECT id FROM conversations WHERE id = ? AND (user_a = ? OR user_b = ?)')
      .get(rawConv, user.id, user.id);
    if (!conv) return jsonError('Conversation not found', 404);
    conversationId = rawConv;
  }

  const file = formData.get('file');
  if (!(file instanceof File)) {
    return jsonError('No image file provided', 400);
  }
  if (file.size <= 0 || file.size > MAX_IMAGE_BYTES) {
    return jsonError('Image must be smaller than 5 MB.', 400);
  }

  const buf = Buffer.from(await file.arrayBuffer());
  const detected = detectImageMagicBytes(buf);
  if (!detected) {
    return jsonError('Only JPEG, PNG, GIF, and WebP images are allowed.', 400);
  }

  const { storedName } = saveUploadedImage(buf, detected.ext);
  const mediaId = generateId();

  getDb()
    .prepare(
      `INSERT INTO media (id, owner_id, stored_name, mime_type, size_bytes, scope, conversation_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(mediaId, user.id, storedName, detected.mime, buf.length, scope, conversationId, Date.now());

  return NextResponse.json(
    {
      mediaId,
      url: `/api/media/${mediaId}`,
      mimeType: detected.mime,
      sizeBytes: buf.length
    },
    { status: 201 }
  );
}
