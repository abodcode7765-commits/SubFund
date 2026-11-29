import { initializeApp, getApps, cert, App } from 'firebase-admin/app';
import { getAuth, Auth } from 'firebase-admin/auth';
import { getFirestore, Firestore } from 'firebase-admin/firestore';

let app: App;
let auth: Auth;
let db: Firestore;

export function initializeFirebaseAdmin(serviceAccountJson: string): void {
  if (getApps().length === 0) {
    const serviceAccount = JSON.parse(serviceAccountJson);
    app = initializeApp({
      credential: cert(serviceAccount),
      projectId: serviceAccount.project_id,
    });
  } else {
    app = getApps()[0];
  }
  auth = getAuth(app);
  db = getFirestore(app);
}

export function getAdminAuth(): Auth {
  if (!auth) throw new Error('Firebase Admin not initialized');
  return auth;
}

export function getAdminDb(): Firestore {
  if (!db) throw new Error('Firebase Admin not initialized');
  return db;
}