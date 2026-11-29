import type { Config, Context } from '@netlify/functions';
import { 
  getAdminDb, 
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
    return createErrorResponse(401, 'جلسة غير صالحة.');
  }

  try {
    const sessionRef = getAdminDb().collection('sessions').doc(auth.claims.session_token_hash || '');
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

export const config: Config = {
  path: '/api/logout',
  method: 'POST'
};