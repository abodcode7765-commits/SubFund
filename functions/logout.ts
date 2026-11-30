import { 
  getAdminDb, 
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
    return createErrorResponse(401, 'جلسة غير صالحة.');
  }

  try {
    const adminDb = await getAdminDb(env);
    const sessionRef = adminDb.collection('sessions').doc(auth.claims.session_token_hash || '');
    const sessionDoc = await sessionRef.get();

    if (sessionDoc.exists) {
      await sessionRef.update({
        revoked_at: new Date(),
      });
    }

    return createSuccessResponse({ message: 'تم تسجيل الخروج بنجاح.' });

  } catch (error: any) {
    console.error('Logout error:', error);
    return createErrorResponse(500, 'حدث خطأ في تسجيل الخروج.');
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