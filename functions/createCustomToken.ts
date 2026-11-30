import { 
  getAdminDb, 
  getAdminAuth,
  corsHeaders, 
  createErrorResponse, 
  createSuccessResponse, 
  handleOptions, 
  verifyAuthToken
} from './_shared';

export const onRequestPost = async (context: any) => {
  const { request, env } = context;
  
  if (request.method === 'OPTIONS') return handleOptions();
  if (request.method !== 'POST') return createErrorResponse(405, 'Method not allowed');

  const authHeader = request.headers.get('authorization');
  const auth = await verifyAuthToken(authHeader);
  
  if (!auth) {
    return createErrorResponse(401, 'جلسة غير صالحة أو منتهية.');
  }

  try {
    const adminDb = await getAdminDb(env);
    const adminAuth = await getAdminAuth(env);
    
    const sessionRef = adminDb.collection('sessions').doc(auth.claims.session_token_hash || '');
    const sessionDoc = await sessionRef.get();

    if (!sessionDoc.exists) {
      return createErrorResponse(401, 'جلسة غير صالحة أو منتهية.');
    }

    const sessionData = sessionDoc.data();
    const now = new Date();

    if (sessionData.revoked_at || new Date(sessionData.expires_at).getTime() < Date.now()) {
      return createErrorResponse(401, 'جلسة منتهية أو ملغاة.');
    }

    const userRef = adminDb.collection('system_users').doc(sessionData.user_id);
    const userDoc = await userRef.get();

    if (!userDoc.exists) {
      return createErrorResponse(401, 'المستخدم غير موجود.');
    }

    const userData = userDoc.data();
    if (userData.status === 'معطل') {
      return createErrorResponse(403, 'هذا الحساب معطل حالياً.');
    }

    const customToken = await getAdminAuth(env).then(auth => 
      auth.createCustomToken(sessionData.user_id, {
        role: userData.role,
        group_id: userData.group_id || null,
        permissions: userData.permissions || [],
        status: userData.status,
        session_token_hash: auth.claims.session_token_hash || ''
      })
    );

    return createSuccessResponse({ customToken });

  } catch (error: any) {
    console.error('Create custom token error:', error);
    return createErrorResponse(500, 'حدث خطأ في إنشاء رمز الجلسة.');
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