import type { Config, Context } from '@netlify/functions';
import { getAdminAuth, getAdminDb, corsHeaders, createErrorResponse, createSuccessResponse, handleOptions, verifyAuthToken, checkRateLimit } from './utils';

const SESSION_EXPIRY_HOURS = 24;
const crypto = require('crypto');

function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function verifyPassword(password: string, salt: string, hash: string): boolean {
  const computedHash = crypto.pbkdf2Sync(password, salt, 100000, 32, 'sha256').toString('hex');
  return computedHash === hash;
}

export default async (request: Request, context: Context) => {
  if (request.method === 'OPTIONS') return handleOptions();
  if (request.method !== 'POST') return createErrorResponse(405, 'Method not allowed');

  const clientIP = request.headers.get('x-forwarded-for') || 'unknown';
  if (!checkRateLimit(`login:${clientIP}`, 10, 60000)) {
    return createErrorResponse(429, 'محاولات كثيرة جداً. يرجى المحاولة لاحقاً.');
  }

  try {
    const body = await request.json();
    const { username, password } = body;

    if (!username || !password) {
      return createErrorResponse(400, 'اسم المستخدم وكلمة المرور مطلوبان.');
    }

    const usersRef = getAdminDb().collection('system_users');
    const snapshot = await usersRef
      .where('username', '==', username.trim().toLowerCase())
      .limit(1)
      .get();

    if (snapshot.empty) {
      return createErrorResponse(401, 'اسم المستخدم أو كلمة المرور غير صحيحة.');
    }

    const userDoc = snapshot.docs[0];
    const userData = userDoc.data();

    if (userData.status === 'معطل') {
      return createErrorResponse(403, 'هذا الحساب معطل حالياً. يرجى التواصل مع مدير الصندوق.');
    }

    let salt = userData.password_salt;
    let hash = userData.password_hash;

    if (!salt || !hash) {
      return createErrorResponse(500, 'الحساب غير مكتمل. يرجى التواصل مع مدير الصندوق.');
    }

    if (!verifyPassword(password, salt, hash)) {
      return createErrorResponse(401, 'اسم المستخدم أو كلمة المرور غير صحيحة.');
    }

    const sessionToken = generateSessionToken();
    const sessionTokenHash = hashSessionToken(sessionToken);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + SESSION_EXPIRY_HOURS * 60 * 60 * 1000);

    await getAdminDb().collection('sessions').doc(sessionTokenHash).set({
      user_id: userDoc.id,
      token_hash: sessionTokenHash,
      created_at: now,
      expires_at: expiresAt,
      revoked_at: null,
      user_agent: request.headers.get('user-agent') || 'unknown',
      ip_hash: crypto.createHash('sha256').update(clientIP).digest('hex').substring(0, 16),
      last_activity_at: now,
    });

    return createSuccessResponse({
      sessionToken,
      user: {
        uid: userDoc.id,
        name: userData.name,
        username: userData.username,
        role: userData.role,
        groupId: userData.group_id || null,
        groupName: userData.group_name || '',
        permissions: userData.permissions || [],
        status: userData.status,
      },
      expiresAt: expiresAt.getTime(),
    });

  } catch (error: any) {
    console.error('Login error:', error);
    return createErrorResponse(500, 'حدث خطأ في تسجيل الدخول. يرجى المحاولة مرة أخرى.');
  }
};

export const config: Config = {
  path: '/api/login',
  method: 'POST'
};