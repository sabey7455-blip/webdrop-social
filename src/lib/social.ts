import { getDb } from './db';

export interface PublicUserRow {
  id: string;
  username: string;
  display_name: string;
  age: number;
  gender: string;
  country: string;
  city: string;
  native_language: string;
  learning_language: string;
  looking_for: string;
  bio: string;
  interests_json: string;
  avatar_url: string | null;
  role: 'user' | 'admin';
  created_at: number;
  last_active_at: number;
}

export interface PublicUser {
  id: string;
  username: string;
  displayName: string;
  age: number;
  gender: string;
  country: string;
  city: string;
  nativeLanguage: string;
  learningLanguage: string;
  lookingFor: string;
  bio: string;
  interests: string[];
  avatarUrl: string | null;
  role: 'user' | 'admin';
  createdAt: number;
  lastActiveAt: number;
  isOnline: boolean;
}

export const PUBLIC_USER_COLS = `
  id, username, display_name, age, gender, country, city,
  native_language, learning_language, looking_for, bio,
  interests_json, avatar_url, role, created_at, last_active_at
`;

export function safeParseInterests(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed.filter((x) => typeof x === 'string').slice(0, 8);
    return [];
  } catch {
    return [];
  }
}

export function toPublicUser(row: PublicUserRow): PublicUser {
  const isOnline = Date.now() - row.last_active_at < 5 * 60_000;
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    age: row.age,
    gender: row.gender,
    country: row.country,
    city: row.city,
    nativeLanguage: row.native_language,
    learningLanguage: row.learning_language,
    lookingFor: row.looking_for,
    bio: row.bio,
    interests: safeParseInterests(row.interests_json),
    avatarUrl: row.avatar_url,
    role: row.role === 'admin' ? 'admin' : 'user',
    createdAt: row.created_at,
    lastActiveAt: row.last_active_at,
    isOnline
  };
}

export function canonicalPair(userA: string, userB: string): [string, string] {
  return userA < userB ? [userA, userB] : [userB, userA];
}

export function isBlockedBetween(userA: string, userB: string): boolean {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT 1 FROM blocks
       WHERE (blocker_id = ? AND blocked_id = ?) OR (blocker_id = ? AND blocked_id = ?)
       LIMIT 1`
    )
    .get(userA, userB, userB, userA);
  return Boolean(row);
}

export function getConnectionStateBetween(meId: string, targetId: string) {
  const db = getDb();
  const r = db
    .prepare(
      `SELECT id, requester_id, recipient_id, status
       FROM connections
       WHERE kind = 'friend'
         AND ((requester_id = ? AND recipient_id = ?) OR (requester_id = ? AND recipient_id = ?))
       LIMIT 1`
    )
    .get(meId, targetId, targetId, meId) as
    | {
        id: string;
        requester_id: string;
        recipient_id: string;
        status: 'pending' | 'accepted';
      }
    | undefined;

  if (!r) return { friend: { status: 'none' as const, connectionId: null } };
  if (r.status === 'accepted') return { friend: { status: 'accepted' as const, connectionId: r.id } };
  return {
    friend: {
      status: r.requester_id === meId ? ('outgoing' as const) : ('incoming' as const),
      connectionId: r.id
    }
  };
}
