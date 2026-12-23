# Webdrop

International social, language-exchange, QR discovery, classic square photo stories, and encrypted chat platform — styled in **deep crimson burgundy & warm ivory cream glassmorphism**.

## Features
- **Auth & Sessions**: Sign up (13+), login with Remember Me, `scrypt` password hashing with per-user salts, SHA-256 hashed session tokens in SQLite, `HttpOnly; SameSite=Lax` cookies, active session viewer, and revoke-other-devices.
- **International Discovery (`/discover`)**: Search & filter real member profiles worldwide by **country**, **age range (13–100)**, **gender**, **language**, **interest/intent**, and keyword.
- **QR Connect (`/qr`)**: Personal branded QR code card (`Save PNG` / `Copy Link`) + live webcam QR scanner (`jsqr`), QR image upload fallback, and `@username` lookup.
- **Classic Photo Stories (`/feed` & `/u/[username]`)**: Square 1:1 photo posts with vintage film filters (`Original`, `Warm Ivory`, `Crimson Film`, `Vintage 2012`, `Noir`), likes, comments, 3-column profile photo grid with lightbox, and owner delete.
- **Friends System (`/connections`)**: Mutual friend requests — both people must accept before joining each other's Friends list (accept, decline, cancel, remove).
- **Encrypted Chat (`/messages`)**: Per-conversation **AES-256-GCM** encrypted messages at rest (HKDF-SHA256 derived keys), emoji picker, private photo attachments with zoom lightbox, delete message, and delete conversation.
- **Safety & Account Controls (`/settings`)**: Report users/posts/messages, block/unblock users, edit profile & avatar, change password, view active sessions, and password-confirmed **permanent account deletion** (cascades DB rows and removes stored media files).
- **Admin Control Panel (`/admin`)**: Owner-only moderation dashboard with live stats, report reviews (`open` / `resolved` / `dismissed` with admin notes), user moderation (1d/7d/30d suspend with session revocation, permanent ban, reactivate, cascade delete), post removal, and full audit log (`admin_actions`).

## Security Architecture
- **No secrets hardcoded in source**: Encryption master key is read from `CHAT_ENCRYPTION_KEY` in `.env.local` (or auto-generated into gitignored `.data/master.key` with mode `0600` for zero-config local dev). Admin promotion never uses hardcoded emails or passwords.
- **Strict input validation**: Zod schemas on every API endpoint (`src/lib/validation.ts`).
- **Rate limiting**: Sliding-window per-IP and per-account rate limiting with HTTP `429` + `Retry-After` (`src/lib/rateLimit.ts`).
- **CSRF & security headers**: Same-origin check on state-changing requests, CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Permissions-Policy: camera=(self)`.
- **Safe image uploads**: Magic-byte verification (JPEG/PNG/GIF/WebP only — blocks SVGs & scripts), 5 MB cap, UUID filenames stored outside `/public` in `.data/uploads/`, served via `/api/media/[id]` with membership checks for chat images.

## Run Locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000` and register an account (13+). Webdrop only shows real registered members (no fake or demo profiles are seeded).

## Admin Panel & Owner Promotion

Promote your account using either method (no hardcoded credentials):

1. **Environment variable (recommended for production)**: Set `ADMIN_EMAILS=you@example.com` (comma-separated lowercase emails) in `.env.local`. Matching accounts are automatically promoted on registration, login, and session check.
2. **Local CLI**: After registering an account, run:

```bash
npm run make-admin -- you@example.com
```

Once promoted, the **Admin** link appears in your sidebar and `/admin` unlocks moderation APIs. Regular users receive `403 Forbidden` on all `/api/admin/**` endpoints.

## Android Build (Capacitor)

```bash
# Standard user app (com.webdrop.social)
CAPACITOR_SERVER_URL=https://your-domain.com npm run android:sync

# Dedicated Admin app (com.webdrop.admin -> /admin)
CAPACITOR_SERVER_URL=https://your-domain.com npm run android:sync:admin

npm run android:open
```

## Environment Variables (Production)

Copy `.env.example` to `.env.local` and set:

```bash
CHAT_ENCRYPTION_KEY=<64-hex-character-32-byte-key>
ADMIN_EMAILS=owner@your-domain.com
TRUSTED_ORIGINS=https://your-domain.com
NODE_ENV=production
```
