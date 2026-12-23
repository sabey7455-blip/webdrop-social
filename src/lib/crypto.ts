import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const DATA_DIR = path.join(process.cwd(), '.data');
const MASTER_KEY_PATH = path.join(DATA_DIR, 'master.key');

let cachedMasterKey: Buffer | null = null;

/**
 * Loads the 32-byte server master encryption key.
 * Priority:
 *   1. process.env.CHAT_ENCRYPTION_KEY (64 hex chars — recommended for production)
 *   2. .data/master.key (auto-generated on first local run, gitignored, mode 0600)
 * Never hardcoded in source control and never sent to the browser.
 */
function getMasterKey(): Buffer {
  if (cachedMasterKey) return cachedMasterKey;

  const envHex = process.env.CHAT_ENCRYPTION_KEY?.trim();
  if (envHex) {
    if (!/^[0-9a-fA-F]{64}$/.test(envHex)) {
      throw new Error('CHAT_ENCRYPTION_KEY must be a 64-character hex string (32 bytes).');
    }
    cachedMasterKey = Buffer.from(envHex, 'hex');
    return cachedMasterKey;
  }

  fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  if (fs.existsSync(MASTER_KEY_PATH)) {
    const fileHex = fs.readFileSync(MASTER_KEY_PATH, 'utf8').trim();
    if (/^[0-9a-fA-F]{64}$/.test(fileHex)) {
      cachedMasterKey = Buffer.from(fileHex, 'hex');
      return cachedMasterKey;
    }
  }

  const generated = crypto.randomBytes(32);
  fs.writeFileSync(MASTER_KEY_PATH, generated.toString('hex'), { mode: 0o600 });
  cachedMasterKey = generated;
  return cachedMasterKey;
}

/**
 * Derives a unique 256-bit key per conversation using HKDF-SHA256.
 */
function deriveConversationKey(conversationId: string): Buffer {
  const master = getMasterKey();
  const derived = crypto.hkdfSync(
    'sha256',
    master,
    Buffer.from(conversationId, 'utf8'),
    Buffer.from('webdrop-chat-aes256gcm-v1', 'utf8'),
    32
  );
  return Buffer.from(derived);
}

export interface EncryptedPayload {
  ciphertext: string;
  iv: string;
  authTag: string;
}

export function encryptMessageText(plaintext: string, conversationId: string): EncryptedPayload {
  const key = deriveConversationKey(conversationId);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from(conversationId, 'utf8'));
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return {
    ciphertext: encrypted.toString('base64'),
    iv: iv.toString('base64'),
    authTag: authTag.toString('base64')
  };
}

export function decryptMessageText(
  ciphertext: string,
  iv: string,
  authTag: string,
  conversationId: string
): string {
  try {
    if (!ciphertext) return '';
    const key = deriveConversationKey(conversationId);
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64'));
    decipher.setAAD(Buffer.from(conversationId, 'utf8'));
    decipher.setAuthTag(Buffer.from(authTag, 'base64'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(ciphertext, 'base64')),
      decipher.final()
    ]);
    return decrypted.toString('utf8');
  } catch {
    return '[Encrypted message could not be verified]';
  }
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 }).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, expectedHex] = parts;
  const expected = Buffer.from(expectedHex, 'hex');
  const actual = crypto.scryptSync(password, salt, expected.length, { N: 16384, r: 8, p: 1 });
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

export function generateOpaqueToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('base64url');
}

export function hashSessionToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken, 'utf8').digest('hex');
}

export function generateId(): string {
  return crypto.randomUUID();
}
