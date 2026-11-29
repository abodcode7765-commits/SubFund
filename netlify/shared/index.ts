import { initializeApp, getApps, cert, App } from 'firebase-admin/app';
import { getAuth, Auth } from 'firebase-admin/auth';
import { getFirestore, Firestore } from 'firebase-admin/firestore';
const crypto = require('crypto');

// ============================================================
// Constants
// ============================================================
export const SESSION_EXPIRY_HOURS = 24;

// ============================================================
// Firebase Admin Initialization
// ============================================================
let adminApp: App;
let adminAuth: Auth;
let adminDb: Firestore;

export function getServiceAccount() {
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');
  if (!privateKey || !process.env.FIREBASE_CLIENT_EMAIL || !process.env.FIREBASE_PROJECT_ID) {
    throw new Error('Missing Firebase Admin credentials in environment variables');
  }
  return {
    projectId: process.env.FIREBASE_PROJECT_ID,
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
    privateKey,
  };
}

export function initializeAdmin() {
  if (getApps().length === 0) {
    const serviceAccount = getServiceAccount();
    adminApp = initializeApp({
      credential: cert(serviceAccount),
      projectId: serviceAccount.projectId,
    });
  } else {
    adminApp = getApps()[0];
  }
  adminAuth = getAuth(adminApp);
  adminDb = getFirestore(adminApp);
  return { adminApp, adminAuth, adminDb };
}

export function getAdminAuth(): Auth {
  if (!adminAuth) initializeAdmin();
  return adminAuth;
}

export function getAdminDb(): Firestore {
  if (!adminDb) initializeAdmin();
  return adminDb;
}

// ============================================================
// CORS & Response Helpers
// ============================================================
export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json'
};

export function createErrorResponse(status: number, message: string) {
  return new Response(JSON.stringify({ success: false, error: message }), {
    status,
    headers: corsHeaders
  });
}

export function createSuccessResponse(data: any) {
  return new Response(JSON.stringify({ success: true, ...data }), {
    status: 200,
    headers: corsHeaders
  });
}

export async function handleOptions(): Promise<Response> {
  return new Response(null, { status: 204, headers: corsHeaders });
}

// ============================================================
// Rate Limiting
// ============================================================
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();

export function checkRateLimit(identifier: string, maxRequests = 30, windowMs = 60000): boolean {
  const now = Date.now();
  const record = rateLimitMap.get(identifier);
  
  if (!record || now > record.resetAt) {
    rateLimitMap.set(identifier, { count: 1, resetAt: now + windowMs });
    return true;
  }
  
  if (record.count >= maxRequests) {
    return false;
  }
  
  record.count++;
  return true;
}

// ============================================================
// Session & Password Utilities
// ============================================================
export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function verifyPassword(password: string, salt: string, hash: string): boolean {
  const computedHash = crypto.pbkdf2Sync(password, salt, 100000, 32, 'sha256').toString('hex');
  return computedHash === hash;
}

// ============================================================
// JWT Token Verification
// ============================================================
export async function verifyAuthToken(authHeader: string | null): Promise<{ uid: string; claims: any } | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  
  const token = authHeader.substring(7);
  try {
    const decoded = await getAdminAuth().verifyIdToken(token);
    return { uid: decoded.uid, claims: decoded };
  } catch (error) {
    console.error('Token verification failed:', error);
    return null;
  }
}

export { crypto };