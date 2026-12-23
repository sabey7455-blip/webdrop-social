import { z } from 'zod';

const USERNAME_RE = /^[a-z0-9_]{3,24}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(val: string): boolean {
  return UUID_RE.test(val);
}

export function sanitizeText(value: string): string {
  // Strip ASCII control characters except newline/tab
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
}

export const registerSchema = z.object({
  displayName: z.string().transform(sanitizeText).pipe(z.string().min(2, 'Name must be at least 2 characters').max(50, 'Name is too long')),
  username: z.string().trim().toLowerCase().regex(USERNAME_RE, 'Username must be 3-24 chars: lowercase letters, numbers, or _'),
  email: z.string().trim().toLowerCase().email('Enter a valid email address').max(120),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password is too long')
    .regex(/[A-Za-z]/, 'Password must include a letter')
    .regex(/[0-9]/, 'Password must include a number'),
  confirmPassword: z.string(),
  age: z.coerce.number().int().min(13, 'You must be 13 or older').max(100, 'Enter a valid age'),
  gender: z.enum(['female', 'male', 'non-binary', 'prefer-not-to-say']),
  country: z.string().trim().min(2).max(10),
  nativeLanguage: z.string().trim().min(2).max(40).default('English'),
  learningLanguage: z.string().trim().min(2).max(40).default('Japanese'),
  acceptTerms: z.literal(true, { message: 'Please accept the Terms & Privacy Policy' })
}).refine((d) => d.password === d.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword']
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address').max(120),
  password: z.string().min(1, 'Password is required').max(128),
  rememberMe: z.boolean().optional().default(false)
});

export const profileUpdateSchema = z.object({
  displayName: z.string().transform(sanitizeText).pipe(z.string().min(2).max(50)).optional(),
  username: z.string().trim().toLowerCase().regex(USERNAME_RE, 'Invalid username').optional(),
  age: z.coerce.number().int().min(13).max(100).optional(),
  gender: z.enum(['female', 'male', 'non-binary', 'prefer-not-to-say']).optional(),
  country: z.string().trim().min(2).max(10).optional(),
  city: z.string().transform(sanitizeText).pipe(z.string().max(60)).optional(),
  nativeLanguage: z.string().trim().min(2).max(40).optional(),
  learningLanguage: z.string().trim().min(2).max(40).optional(),
  lookingFor: z.enum(['language', 'friends', 'culture']).optional(),
  bio: z.string().transform(sanitizeText).pipe(z.string().max(320)).optional(),
  interests: z.array(z.string().transform(sanitizeText).pipe(z.string().min(1).max(24))).max(8).optional(),
  avatarMediaId: z.string().regex(UUID_RE).nullable().optional()
});

export const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1, 'Current password required').max(128),
  newPassword: z
    .string()
    .min(8, 'New password must be at least 8 characters')
    .max(128)
    .regex(/[A-Za-z]/, 'Must include a letter')
    .regex(/[0-9]/, 'Must include a number'),
  confirmPassword: z.string()
}).refine((d) => d.newPassword === d.confirmPassword, {
  message: 'New passwords do not match',
  path: ['confirmPassword']
});

export const deleteAccountSchema = z.object({
  password: z.string().min(1, 'Password is required to delete your account').max(128),
  confirmPhrase: z.literal('DELETE', { message: 'Type DELETE to confirm' })
});

export const createPostSchema = z.object({
  mediaId: z.string().regex(UUID_RE, 'Please upload an image first'),
  caption: z.string().transform(sanitizeText).pipe(z.string().max(600)).default(''),
  location: z.string().transform(sanitizeText).pipe(z.string().max(80)).default(''),
  filter: z.enum(['original', 'warm', 'crimson', 'vintage', 'mono']).default('original')
});

export const createCommentSchema = z.object({
  body: z.string().transform(sanitizeText).pipe(z.string().min(1, 'Write a comment first').max(400))
});

export const connectionRequestSchema = z.object({
  targetUserId: z.string().regex(UUID_RE, 'Invalid user'),
  kind: z.enum(['friend']).default('friend')
});

export const connectionRespondSchema = z.object({
  action: z.enum(['accept', 'decline', 'cancel'])
});

export const startConversationSchema = z.object({
  targetUserId: z.string().regex(UUID_RE, 'Invalid user')
});

export const sendMessageSchema = z.object({
  text: z.string().transform(sanitizeText).pipe(z.string().max(2000)).default(''),
  mediaId: z.string().regex(UUID_RE).nullable().optional()
}).refine((d) => d.text.length > 0 || Boolean(d.mediaId), {
  message: 'Message cannot be empty'
});

export const blockSchema = z.object({
  targetUserId: z.string().regex(UUID_RE, 'Invalid user')
});

export const reportSchema = z.object({
  targetType: z.enum(['user', 'post', 'message']),
  targetId: z.string().regex(UUID_RE, 'Invalid target ID'),
  reason: z.enum(['spam', 'harassment', 'inappropriate', 'impersonation', 'safety', 'other']),
  details: z.string().transform(sanitizeText).pipe(z.string().max(500)).default('')
});

export const userSearchQuerySchema = z.object({
  q: z.string().trim().max(60).optional().default(''),
  country: z.string().trim().max(10).optional().default(''),
  gender: z.enum(['', 'female', 'male', 'non-binary', 'prefer-not-to-say']).optional().default(''),
  minAge: z.coerce.number().int().min(13).max(100).optional().default(13),
  maxAge: z.coerce.number().int().min(13).max(100).optional().default(100),
  language: z.string().trim().max(40).optional().default(''),
  lookingFor: z.enum(['', 'language', 'friends', 'culture']).optional().default('')
});

export const adminUserActionSchema = z.object({
  action: z.enum(['suspend', 'ban', 'activate']),
  days: z.union([z.literal(1), z.literal(7), z.literal(30)]).optional(),
  reason: z.string().transform(sanitizeText).pipe(z.string().max(400)).optional().default('')
});

export const adminReportUpdateSchema = z.object({
  status: z.enum(['resolved', 'dismissed', 'open']),
  adminNote: z.string().transform(sanitizeText).pipe(z.string().max(500)).optional()
});

export const adminReportStatusFilterSchema = z.enum(['', 'all', 'open', 'resolved', 'dismissed']).default('all');

