import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

interface Env {
  FIREBASE_PROJECT_ID: string;
  FIREBASE_CLIENT_EMAIL: string;
  FIREBASE_PRIVATE_KEY: string;
}

let adminApp: any;
let adminAuth: any;
let adminDb: any;

export function getServiceAccount(env: Env) {
  const privateKey = env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');
  if (!privateKey || !env.FIREBASE_CLIENT_EMAIL || !env.FIREBASE_PROJECT_ID) {
    throw new Error('Missing Firebase Admin credentials');
  }
  return {
    projectId: env.FIREBASE_PROJECT_ID,
    clientEmail: env.FIREBASE_CLIENT_EMAIL,
    privateKey,
  };
}

export async function initializeAdmin(env: Env) {
  const { initializeApp, getApps, cert } = await import('firebase-admin/app');
  const { getAuth } = await import('firebase-admin/auth');
  const { getFirestore } = await import('firebase-admin/firestore');
  
  if (getApps().length === 0) {
    const serviceAccount = getServiceAccount(env);
    initializeApp({
      credential: cert(serviceAccount),
      projectId: serviceAccount.projectId,
    });
  }
  
  const adminApp = (await import('firebase-admin/app')).getApps()[0];
  const adminAuth = getAuth(adminApp);
  const adminDb = getFirestore(adminApp);
  return { adminAuth, adminDb };
}

export function getAdminAuth(env: any) {
  return initializeAdmin(env).then(({ adminAuth }) => adminAuth);
}

export function getAdminDb(env: any) {
  return initializeAdmin(env).then(({ adminDb }) => adminDb);
}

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

export function generateSessionToken(): string {
  const crypto = require('crypto');
  return crypto.randomBytes(32).toString('hex');
}

export function hashSessionToken(token: string): string {
  const crypto = require('crypto');
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function verifyPassword(password: string, salt: string, hash: string): boolean {
  const crypto = require('crypto');
  const computedHash = crypto.pbkdf2Sync(password, salt, 100000, 32, 'sha256').toString('hex');
  return computedHash === hash;
}

export const SESSION_EXPIRY_HOURS = 24;