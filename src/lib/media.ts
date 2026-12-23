import fs from 'node:fs';
import path from 'node:path';
import { generateId } from './crypto';

export const UPLOADS_DIR = path.join(process.cwd(), '.data', 'uploads');
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

export type DetectedImage = { ext: string; mime: string };

/**
 * Detects real image file format from magic bytes (prevents spoofed Content-Type & SVG XSS).
 */
export function detectImageMagicBytes(buf: Buffer): DetectedImage | null {
  if (buf.length < 12) return null;

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { ext: 'png', mime: 'image/png' };
  }
  // GIF: GIF87a or GIF89a
  if (
    buf[0] === 0x47 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x38 &&
    (buf[4] === 0x37 || buf[4] === 0x39) &&
    buf[5] === 0x61
  ) {
    return { ext: 'gif', mime: 'image/gif' };
  }
  // WebP: RIFF....WEBP
  if (
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46 &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }

  return null;
}

export function saveUploadedImage(buf: Buffer, ext: string): { storedName: string } {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true, mode: 0o700 });
  const safeExt = ['jpg', 'png', 'gif', 'webp'].includes(ext) ? ext : 'jpg';
  const storedName = `${generateId()}.${safeExt}`;
  const fullPath = resolveSafeUploadPath(storedName);
  fs.writeFileSync(fullPath, buf, { mode: 0o600 });
  return { storedName };
}

export function resolveSafeUploadPath(storedName: string): string {
  const base = path.basename(storedName);
  if (!/^[0-9a-f-]{36}\.(jpg|png|gif|webp)$/i.test(base)) {
    throw new Error('Invalid stored media filename');
  }
  const resolved = path.resolve(UPLOADS_DIR, base);
  if (!resolved.startsWith(path.resolve(UPLOADS_DIR) + path.sep)) {
    throw new Error('Path traversal rejected');
  }
  return resolved;
}

export function deleteStoredFile(storedName: string | null | undefined): void {
  if (!storedName) return;
  try {
    const fullPath = resolveSafeUploadPath(storedName);
    if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
  } catch {
    // Ignore missing or already-removed files
  }
}
