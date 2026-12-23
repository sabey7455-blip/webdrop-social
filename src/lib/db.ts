import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { encryptMessageText, generateId, generateOpaqueToken, hashPassword } from './crypto';

const DATA_DIR = path.join(process.cwd(), '.data');
const DB_PATH = path.join(DATA_DIR, 'webdrop.db');

declare global {
  var __webdropDb: Database.Database | undefined;
}

export function getDb(): Database.Database {
  if (global.__webdropDb) return global.__webdropDb;

  fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  const db = new Database(DB_PATH);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');

  initSchema(db);
  seedDemoProfiles(db);

  global.__webdropDb = db;
  return db;
}

function initSchema(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      display_name TEXT NOT NULL,
      age INTEGER NOT NULL CHECK(age >= 13 AND age <= 100),
      gender TEXT NOT NULL CHECK(gender IN ('female', 'male', 'non-binary', 'prefer-not-to-say')),
      country TEXT NOT NULL,
      city TEXT NOT NULL DEFAULT '',
      native_language TEXT NOT NULL DEFAULT 'English',
      learning_language TEXT NOT NULL DEFAULT 'Japanese',
      looking_for TEXT NOT NULL DEFAULT 'language' CHECK(looking_for IN ('language', 'friends', 'culture')),
      bio TEXT NOT NULL DEFAULT '',
      interests_json TEXT NOT NULL DEFAULT '[]',
      avatar_media_id TEXT,
      avatar_url TEXT,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      last_active_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      user_agent TEXT NOT NULL DEFAULT '',
      remember_me INTEGER NOT NULL DEFAULT 0,
      expires_at INTEGER NOT NULL,
      created_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS media (
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL,
      stored_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      scope TEXT NOT NULL CHECK(scope IN ('avatar', 'post', 'chat')),
      conversation_id TEXT,
      created_at INTEGER NOT NULL,
      FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS posts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      media_id TEXT,
      image_url TEXT NOT NULL,
      caption TEXT NOT NULL DEFAULT '',
      location TEXT NOT NULL DEFAULT '',
      filter TEXT NOT NULL DEFAULT 'original',
      created_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS post_likes (
      post_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      PRIMARY KEY (post_id, user_id),
      FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS post_comments (
      id TEXT PRIMARY KEY,
      post_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      body TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS connections (
      id TEXT PRIMARY KEY,
      requester_id TEXT NOT NULL,
      recipient_id TEXT NOT NULL,
      kind TEXT NOT NULL CHECK(kind IN ('friend')),
      status TEXT NOT NULL CHECK(status IN ('pending', 'accepted')),
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      UNIQUE(requester_id, recipient_id, kind),
      CHECK(requester_id != recipient_id),
      FOREIGN KEY (requester_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (recipient_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS conversations (
      id TEXT PRIMARY KEY,
      user_a TEXT NOT NULL,
      user_b TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      last_message_at INTEGER NOT NULL,
      UNIQUE(user_a, user_b),
      CHECK(user_a != user_b),
      FOREIGN KEY (user_a) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (user_b) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL,
      sender_id TEXT NOT NULL,
      ciphertext TEXT NOT NULL DEFAULT '',
      iv TEXT NOT NULL DEFAULT '',
      auth_tag TEXT NOT NULL DEFAULT '',
      media_id TEXT,
      image_url TEXT,
      created_at INTEGER NOT NULL,
      read_at INTEGER,
      FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
      FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS blocks (
      blocker_id TEXT NOT NULL,
      blocked_id TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      PRIMARY KEY (blocker_id, blocked_id),
      CHECK(blocker_id != blocked_id),
      FOREIGN KEY (blocker_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (blocked_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS reports (
      id TEXT PRIMARY KEY,
      reporter_id TEXT NOT NULL,
      target_type TEXT NOT NULL CHECK(target_type IN ('user', 'post', 'message')),
      target_id TEXT NOT NULL,
      reason TEXT NOT NULL,
      details TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'open',
      created_at INTEGER NOT NULL,
      FOREIGN KEY (reporter_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_users_country_age ON users(country, age);
    CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);
    CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_posts_created ON posts(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_posts_user ON posts(user_id);
    CREATE INDEX IF NOT EXISTS idx_messages_conv ON messages(conversation_id, created_at ASC);
    CREATE INDEX IF NOT EXISTS idx_connections_users ON connections(requester_id, recipient_id, status);
    CREATE INDEX IF NOT EXISTS idx_blocks_pair ON blocks(blocker_id, blocked_id);
  `);
}

function seedDemoProfiles(db: Database.Database) {
  const count = (db.prepare('SELECT COUNT(*) AS c FROM users').get() as { c: number }).c;
  if (count > 0) return;

  const now = Date.now();
  const insertUser = db.prepare(`
    INSERT INTO users (
      id, email, username, password_hash, display_name, age, gender, country, city,
      native_language, learning_language, looking_for, bio, interests_json,
      avatar_media_id, avatar_url, is_demo, created_at, last_active_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, 1, ?, ?)
  `);

  const profiles = [
    {
      id: '11111111-1111-4111-8111-111111111101',
      email: 'hana.demo@webdrop.local',
      username: 'hana_kyoto',
      displayName: 'Hana Sato',
      age: 24,
      gender: 'female',
      country: 'JP',
      city: 'Kyoto',
      nativeLanguage: 'Japanese',
      learningLanguage: 'English',
      lookingFor: 'language',
      bio: 'Film photographer & matcha enthusiast wandering Kyoto alleys at dusk. Happy to trade Japanese practice for English stories.',
      interests: ['Photography', 'Languages', 'Tea', 'Cinema'],
      avatarUrl: '/seed/kyoto.jpg',
      postImage: '/seed/kyoto.jpg',
      postCaption: 'Rainy lanterns along Pontocho just before dusk. Shot on 35mm.',
      postLocation: 'Kyoto, Japan',
      postFilter: 'warm'
    },
    {
      id: '11111111-1111-4111-8111-111111111102',
      email: 'minji.demo@webdrop.local',
      username: 'minji_seoul',
      displayName: 'Minji Park',
      age: 22,
      gender: 'female',
      country: 'KR',
      city: 'Seoul',
      nativeLanguage: 'Korean',
      learningLanguage: 'French',
      lookingFor: 'friends',
      bio: 'Cafe hopper in Seongsu-dong collecting vinyl records and postcards from around the world.',
      interests: ['Coffee', 'Music', 'Travel', 'Design'],
      avatarUrl: '/seed/seoul.jpg',
      postImage: '/seed/seoul.jpg',
      postCaption: 'Quiet weekday afternoon — oat latte, warm croissant, and dried roses.',
      postLocation: 'Seoul, South Korea',
      postFilter: 'vintage'
    },
    {
      id: '11111111-1111-4111-8111-111111111103',
      email: 'camille.demo@webdrop.local',
      username: 'camille_paris',
      displayName: 'Camille Laurent',
      age: 25,
      gender: 'female',
      country: 'FR',
      city: 'Paris',
      nativeLanguage: 'French',
      learningLanguage: 'Korean',
      lookingFor: 'culture',
      bio: 'Architecture student who loves rooftop golden hours, classic novels, and late-night language calls.',
      interests: ['Art', 'Books', 'Travel', 'Cinema'],
      avatarUrl: '/seed/paris.jpg',
      postImage: '/seed/paris.jpg',
      postCaption: 'Five minutes of burgundy sky over the rooftops.',
      postLocation: 'Paris, France',
      postFilter: 'crimson'
    },
    {
      id: '11111111-1111-4111-8111-111111111104',
      email: 'arjun.demo@webdrop.local',
      username: 'arjun_jaipur',
      displayName: 'Arjun Mehta',
      age: 23,
      gender: 'male',
      country: 'IN',
      city: 'Jaipur',
      nativeLanguage: 'Hindi',
      learningLanguage: 'Japanese',
      lookingFor: 'language',
      bio: 'Designing interfaces by day, exploring old sandstone courtyards with a camera by evening. Say hi!',
      interests: ['Design', 'Photography', 'History', 'Tech'],
      avatarUrl: '/seed/jaipur.jpg',
      postImage: '/seed/jaipur.jpg',
      postCaption: 'Warm light spilling through carved arches just before sunset.',
      postLocation: 'Jaipur, India',
      postFilter: 'warm'
    },
    {
      id: '11111111-1111-4111-8111-111111111105',
      email: 'lucas.demo@webdrop.local',
      username: 'lucas_rio',
      displayName: 'Lucas Almeida',
      age: 26,
      gender: 'male',
      country: 'BR',
      city: 'Rio de Janeiro',
      nativeLanguage: 'Portuguese',
      learningLanguage: 'Spanish',
      lookingFor: 'friends',
      bio: 'Musician and sunset chaser from Rio. Looking for genuine international friendships and music exchange.',
      interests: ['Music', 'Travel', 'Cooking', 'Night Walks'],
      avatarUrl: '/seed/rio.jpg',
      postImage: '/seed/rio.jpg',
      postCaption: 'Nothing beats the Atlantic turning champagne at twilight.',
      postLocation: 'Rio de Janeiro, Brazil',
      postFilter: 'original'
    }
  ];

  const insertPost = db.prepare(`
    INSERT INTO posts (id, user_id, media_id, image_url, caption, location, filter, created_at)
    VALUES (?, ?, NULL, ?, ?, ?, ?, ?)
  `);
  const insertComment = db.prepare(`
    INSERT INTO post_comments (id, post_id, user_id, body, created_at)
    VALUES (?, ?, ?, ?, ?)
  `);
  const insertLike = db.prepare(`
    INSERT OR IGNORE INTO post_likes (post_id, user_id, created_at) VALUES (?, ?, ?)
  `);

  const tx = db.transaction(() => {
    const postIds: string[] = [];
    profiles.forEach((p, idx) => {
      // Unpredictable random password hash so demo accounts cannot be hijacked via static credentials
      const randomPassHash = hashPassword(generateOpaqueToken(24));
      insertUser.run(
        p.id,
        p.email,
        p.username,
        randomPassHash,
        p.displayName,
        p.age,
        p.gender,
        p.country,
        p.city,
        p.nativeLanguage,
        p.learningLanguage,
        p.lookingFor,
        p.bio,
        JSON.stringify(p.interests),
        p.avatarUrl,
        now - (idx + 2) * 86_400_000,
        now - idx * 320_000
      );

      const postId = generateId();
      postIds.push(postId);
      insertPost.run(
        postId,
        p.id,
        p.postImage,
        p.postCaption,
        p.postLocation,
        p.postFilter,
        now - (idx + 1) * 7_200_000
      );
    });

    // Cross likes & comments for realistic lively atmosphere
    if (postIds[0]) {
      insertLike.run(postIds[0], profiles[1].id, now - 3_600_000);
      insertLike.run(postIds[0], profiles[3].id, now - 2_800_000);
      insertComment.run(generateId(), postIds[0], profiles[3].id, 'The reflections on the wet stone look unreal.', now - 2_400_000);
    }
    if (postIds[1]) {
      insertLike.run(postIds[1], profiles[2].id, now - 5_000_000);
      insertComment.run(generateId(), postIds[1], profiles[2].id, 'Save me a seat next time I visit Seoul!', now - 4_200_000);
    }
    if (postIds[2]) {
      insertLike.run(postIds[2], profiles[4].id, now - 6_100_000);
    }
    if (postIds[3]) {
      insertLike.run(postIds[3], profiles[0].id, now - 1_900_000);
      insertComment.run(generateId(), postIds[3], profiles[0].id, 'Such warm tones — Jaipur is on my list!', now - 1_500_000);
    }
    if (postIds[4]) {
      insertLike.run(postIds[4], profiles[1].id, now - 4_100_000);
    }

    // Seed one mutual friendship between Minji and Camille
    db.prepare(`
      INSERT OR IGNORE INTO connections (id, requester_id, recipient_id, kind, status, created_at, updated_at)
      VALUES (?, ?, ?, 'friend', 'accepted', ?, ?)
    `).run(generateId(), profiles[1].id, profiles[2].id, now - 500_000, now - 400_000);

    // Seed one encrypted conversation between Hana and Arjun (verifies encryption path at init)
    const [a, b] = [profiles[0].id, profiles[3].id].sort();
    const convId = generateId();
    db.prepare(`
      INSERT OR IGNORE INTO conversations (id, user_a, user_b, created_at, last_message_at)
      VALUES (?, ?, ?, ?, ?)
    `).run(convId, a, b, now - 86_400_000, now - 80_000_000);
    const enc = encryptMessageText('Konnichiwa! Loved your Jaipur sunset shot.', convId);
    db.prepare(`
      INSERT INTO messages (id, conversation_id, sender_id, ciphertext, iv, auth_tag, media_id, image_url, created_at, read_at)
      VALUES (?, ?, ?, ?, ?, ?, NULL, NULL, ?, NULL)
    `).run(generateId(), convId, profiles[0].id, enc.ciphertext, enc.iv, enc.authTag, now - 80_000_000);
  });

  tx();
}
