import type { Config, Context } from '@netlify/functions';
import { 
  getAdminDb, 
  getAdminAuth,
  corsHeaders, 
  createErrorResponse, 
  createSuccessResponse, 
  handleOptions, 
  verifyAuthToken
} from '../shared/index';

export default async (request: Request, context: Context) => {
  if (request.method === 'OPTIONS') return handleOptions();
  if (request.method !== 'POST') return createErrorResponse(405, 'Method not allowed');

  const authHeader = request.headers.get('authorization');
  const auth = await verifyAuthToken(authHeader);
  
  if (!auth) {
    return createErrorResponse(401, 'جلسة غير صالحة أو منتهية.');
  }

  try {
    const sessionRef = getAdminDb().collection('sessions').doc(auth.claims.session_token_hash || '');
    const sessionDoc = await sessionRef.get();

    if (!sessionDoc.exists) {
      return createErrorResponse(401, 'جلسة غير صالحة أو منتهية.');
    }

    const sessionData = sessionDoc.data();
    const now = new Date();

    if (sessionData.revoked_at || new Date(sessionData.expires_at).getTime() < now.getTime()) {
      return createErrorResponse(401, 'جلسة منتهية أو ملغاة.');
    }

    const userRef = getAdminDb().collection('system_users').doc(sessionData.user_id);
    const userDoc = await userRef.get();

    if (!userDoc.exists) {
      return createErrorResponse(401, 'المستخدم غير موجود.');
    }

    const userData = userDoc.data();
    if (userData.status === 'معطل') {
      return createErrorResponse(403, 'هذا الحساب معطل حالياً.');
    }

    const customToken = await getAdminAuth().createCustomToken(sessionData.user_id, {
      role: userData.role,
      group_id: userData.group_id || null,
      permissions: userData.permissions || [],
      status: userData.status,
      session_token_hash: auth.claims.session_token_hash || ''
    });

    return createSuccessResponse({ customToken });

  } catch (error: any) {
    console.error('Create custom token error:', error);
    return createErrorResponse(500, 'حدث خطأ في إنشاء رمز الجلسة.');
  }
};

export const config: Config = {
  path: '/api/createCustomToken',
  method: 'POST'
};