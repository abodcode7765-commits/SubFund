import { onRequest } from '@cloudflare/workers-types';
import { 
  getAdminDb, 
  getAdminAuth,
  corsHeaders, 
  createErrorResponse, 
  createSuccessResponse, 
  handleOptions, 
  checkRateLimit,
  generateSessionToken,
  hashSessionToken,
  verifyPassword,
  SESSION_EXPIRY_HOURS
} from './_shared';

export const onRequestPost = async (context: any) => {
  const { request, env } = context;
  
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

    const adminDb = await getAdminDb(env);
    const usersRef = adminDb.collection('system_users');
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

    await adminDb.collection('sessions').doc(sessionTokenHash).set({
      user_id: userDoc.id,
      token_hash: sessionTokenHash,
      created_at: now,
      expires_at: expiresAt,
      revoked_at: null,
      user_agent: request.headers.get('user-agent') || 'unknown',
      ip_hash: crypto.createHash('sha256').update(clientIP).digest('hex').substring(0, 16),
      last_activity_at: now,
    });

    return new Response(JSON.stringify({
      success: true,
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
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
    });

  } catch (error: any) {
    console.error('Login error:', error);
    return createErrorResponse(500, 'حدث خطأ في تسجيل الدخول. يرجى المحاولة مرة أخرى.');
  }
};

export const onRequestOptions = () => new Response(null, { 
  status: 204, 
  headers: { 
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'POST, OPTIONS'
  }
});