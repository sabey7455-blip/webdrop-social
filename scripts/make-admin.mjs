import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';

const rawEmail = process.argv[2];
if (!rawEmail || !rawEmail.includes('@')) {
  console.error('Usage: npm run make-admin -- <email>');
  process.exit(1);
}

const email = rawEmail.trim().toLowerCase();
const dbPath = path.join(process.cwd(), '.data', 'webdrop.db');

if (!fs.existsSync(dbPath)) {
  console.error(`Database not found at ${dbPath}. Start the app and register an account first.`);
  process.exit(1);
}

const db = new Database(dbPath);
db.pragma('foreign_keys = ON');
db.pragma('busy_timeout = 5000');

const cols = new Set(db.prepare('PRAGMA table_info(users)').all().map((c) => c.name));
if (!cols.has('role')) {
  db.exec(`ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('user', 'admin'))`);
}

const user = db.prepare('SELECT id, email, username, role FROM users WHERE LOWER(email) = ?').get(email);
if (!user) {
  console.error(`No user found with email: ${email}`);
  db.close();
  process.exit(1);
}

if (user.role === 'admin') {
  console.log(`@${user.username} (${user.email}) is already an admin.`);
  db.close();
  process.exit(0);
}

db.prepare(`UPDATE users SET role = 'admin' WHERE id = ?`).run(user.id);
console.log(`Promoted @${user.username} (${user.email}) to admin.`);
db.close();
