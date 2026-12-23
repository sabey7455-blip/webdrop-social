import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { requireApiAuth } from '@/lib/auth';
import { profileUpdateSchema } from '@/lib/validation';
import {
  checkRateLimit,
  csrfErrorResponse,
  jsonError,
  rateLimitResponse,
  verifySameOrigin
} from '@/lib/rateLimit';
import { deleteStoredFile } from '@/lib/media';

export async function PATCH(req: Request) {
  if (!verifySameOrigin(req)) return csrfErrorResponse();
  const { user, error } = await requireApiAuth();
  if (error) return error;

  const rl = checkRateLimit(`profile:${user.id}`, 25, 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return jsonError('Invalid JSON payload', 400);
  }

  const parsed = profileUpdateSchema.safeParse(raw);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message ?? 'Invalid profile fields', 400);
  }

  const d = parsed.data;
  const db = getDb();

  if (d.username && d.username !== user.username) {
    const taken = db.prepare('SELECT id FROM users WHERE username = ? AND id != ?').get(d.username, user.id);
    if (taken) return jsonError('Username is already taken.', 409);
  }

  let nextAvatarMediaId = user.avatarMediaId;
  let nextAvatarUrl = user.avatarUrl;
  let oldAvatarToDelete: string | null = null;

  if (d.avatarMediaId !== undefined) {
    if (d.avatarMediaId === null) {
      if (user.avatarMediaId) {
        const old = db.prepare('SELECT stored_name FROM media WHERE id = ? AND owner_id = ?').get(user.avatarMediaId, user.id) as { stored_name: string } | undefined;
        oldAvatarToDelete = old?.stored_name ?? null;
        db.prepare('DELETE FROM media WHERE id = ? AND owner_id = ?').run(user.avatarMediaId, user.id);
      }
      nextAvatarMediaId = null;
      nextAvatarUrl = null;
    } else {
      const media = db
        .prepare(`SELECT id, stored_name FROM media WHERE id = ? AND owner_id = ? AND scope = 'avatar'`)
        .get(d.avatarMediaId, user.id) as { id: string; stored_name: string } | undefined;
      if (!media) return jsonError('Invalid avatar media upload.', 400);

      if (user.avatarMediaId && user.avatarMediaId !== d.avatarMediaId) {
        const old = db.prepare('SELECT stored_name FROM media WHERE id = ? AND owner_id = ?').get(user.avatarMediaId, user.id) as { stored_name: string } | undefined;
        oldAvatarToDelete = old?.stored_name ?? null;
        db.prepare('DELETE FROM media WHERE id = ? AND owner_id = ?').run(user.avatarMediaId, user.id);
      }
      nextAvatarMediaId = media.id;
      nextAvatarUrl = `/api/media/${media.id}`;
    }
  }

  db.prepare(
    `UPDATE users SET
      display_name = COALESCE(?, display_name),
      username = COALESCE(?, username),
      age = COALESCE(?, age),
      gender = COALESCE(?, gender),
      country = COALESCE(?, country),
      city = COALESCE(?, city),
      native_language = COALESCE(?, native_language),
      learning_language = COALESCE(?, learning_language),
      looking_for = COALESCE(?, looking_for),
      bio = COALESCE(?, bio),
      interests_json = COALESCE(?, interests_json),
      avatar_media_id = ?,
      avatar_url = ?
     WHERE id = ?`
  ).run(
    d.displayName ?? null,
    d.username ?? null,
    d.age ?? null,
    d.gender ?? null,
    d.country ? d.country.toUpperCase() : null,
    d.city ?? null,
    d.nativeLanguage ?? null,
    d.learningLanguage ?? null,
    d.lookingFor ?? null,
    d.bio ?? null,
    d.interests ? JSON.stringify(d.interests) : null,
    nextAvatarMediaId,
    nextAvatarUrl,
    user.id
  );

  if (oldAvatarToDelete) deleteStoredFile(oldAvatarToDelete);

  return NextResponse.json({
    ok: true,
    avatarUrl: nextAvatarUrl,
    username: d.username ?? user.username
  });
}
