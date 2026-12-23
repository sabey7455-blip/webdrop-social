import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';
import { checkRateLimit, getClientIp, rateLimitResponse } from '@/lib/rateLimit';

function buildSuggestions(base: string, existingSet: Set<string>): string[] {
  const clean = base
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, 18) || 'webdrop';

  const suffixes = [
    () => `_${Math.floor(10 + Math.random() * 89)}`,
    () => `_${Math.floor(100 + Math.random() * 899)}`,
    () => `_real`,
    () => `_official`,
    () => `_xo`,
    () => `_01`,
    () => `_in`,
    () => `_${new Date().getFullYear().toString().slice(-2)}`
  ];

  const out: string[] = [];
  const seen = new Set<string>(existingSet);
  for (let i = 0; i < 40 && out.length < 4; i++) {
    const fn = suffixes[i % suffixes.length];
    const maxBase = Math.max(3, 24 - 6);
    const candidate = `${clean.slice(0, maxBase)}${fn()}`.slice(0, 24);
    if (candidate.length >= 3 && /^[a-z0-9_]{3,24}$/.test(candidate) && !seen.has(candidate)) {
      seen.add(candidate);
      out.push(candidate);
    }
  }
  return out;
}

export async function GET(req: Request) {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`check-user:${ip}`, 90, 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  const url = new URL(req.url);
  const raw = (url.searchParams.get('u') ?? '').trim().toLowerCase().replace(/^@/, '');
  if (!/^[a-z0-9_]{3,24}$/.test(raw)) {
    return NextResponse.json({
      available: false,
      valid: false,
      suggestions: []
    });
  }

  const db = getDb();
  const me = await getSessionUser();
  const row = db
    .prepare('SELECT id, username FROM users WHERE username = ?')
    .get(raw) as { id: string; username: string } | undefined;

  if (!row || (me && row.id === me.id)) {
    return NextResponse.json({
      available: true,
      valid: true,
      suggestions: []
    });
  }

  const takenRows = db
    .prepare('SELECT username FROM users WHERE username LIKE ? LIMIT 100')
    .all(`${raw.slice(0, 12)}%`) as Array<{ username: string }>;
  const existingSet = new Set(takenRows.map((r) => r.username));
  existingSet.add(raw);

  return NextResponse.json({
    available: false,
    valid: true,
    suggestions: buildSuggestions(raw, existingSet)
  });
}
