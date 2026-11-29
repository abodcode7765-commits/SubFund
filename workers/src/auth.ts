import { getAdminAuth } from './firebase-admin';

export interface DecodedToken {
  uid: string;
  role?: string;
  group_id?: string;
  permissions?: string[];
  status?: string;
  email?: string;
}

export async function verifyIdToken(idToken: string): Promise<DecodedToken> {
  const auth = getAdminAuth();
  const decoded = await auth.verifyIdToken(idToken);
  return {
    uid: decoded.uid,
    role: (decoded as any).role,
    group_id: (decoded as any).group_id,
    permissions: (decoded as any).permissions,
    status: (decoded as any).status,
    email: decoded.email,
  };
}

export async function requireFundManager(decoded: DecodedToken): Promise<void> {
  if (decoded.role !== 'مدير الصندوق' || decoded.status !== 'نشط') {
    throw new Error('FORBIDDEN: Fund manager only');
  }
}