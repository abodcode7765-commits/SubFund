import { initializeApp, getApps, applicationDefault } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getFunctions, httpsCallable } from 'firebase/functions';

// Must set emulator host BEFORE initializing Firebase Admin
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';
process.env.GOOGLE_APPLICATION_CREDENTIALS = '';

// Initialize Firebase Admin for emulator
if (getApps().length === 0) {
  initializeApp({
    projectId: 'supervision-fund',
    credential: applicationDefault(),
  });
}

const db = getFirestore();

async function testLogin() {
  console.log('🧪 Testing Firebase Functions login...');
  
  // Initialize Firebase client app for callable functions
  const { initializeApp: initializeClientApp, getApps: getClientApps } = await import('firebase/app');
  const { getAuth: getClientAuth } = await import('firebase/auth');
  const { getFunctions: getClientFunctions, httpsCallable: clientHttpsCallable } = await import('firebase/functions');
  
  let clientApp;
  if (getClientApps().length === 0) {
    clientApp = initializeClientApp({
      projectId: 'supervision-fund',
    });
  } else {
    clientApp = getClientApps()[0];
  }
  
  const clientFunctions = getClientFunctions(clientApp, 'us-central1');
  // Connect to emulator
  const { connectFunctionsEmulator } = await import('firebase/functions');
  connectFunctionsEmulator(clientFunctions, 'localhost', 5001);
  
  const loginFn = clientHttpsCallable(clientFunctions, 'login');
  
  try {
    console.log('Calling login function with m.mohsen/password123...');
    const result = await loginFn({ username: 'm.mohsen', password: 'password123' });
    console.log('✅ Login result:', JSON.stringify(result.data, null, 2));
  } catch (error: any) {
    console.error('❌ Login failed:', error.code, error.message);
    console.error('Error details:', error.details);
  }
}

testLogin().then(() => process.exit(0)).catch(() => process.exit(1));