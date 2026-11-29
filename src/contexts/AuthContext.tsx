import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { 
  initializeApp, 
  getApps, 
  FirebaseApp 
} from 'firebase/app';
import { 
  getAuth, 
  signInWithCustomToken, 
  signOut, 
  onAuthStateChanged, 
  User,
  Auth 
} from 'firebase/auth';
import { 
  getFirestore, 
  doc, 
  getDoc, 
  Firestore 
} from 'firebase/firestore';
import { getFunctions, httpsCallable, Functions } from 'firebase/functions';
import { firebaseConfig } from '../config/firebase';
import { PageId } from '../types';

interface SessionUser {
  uid: string;
  name: string;
  username: string;
  role: 'مدير الصندوق' | 'رئيس المجموعة' | 'مسؤول القطات';
  groupId: string | null;
  groupName: string;
  permissions: PageId[];
  status: string;
  mustChangePassword: boolean;
}

interface AuthContextType {
  user: SessionUser | null;
  loading: boolean;
  authInitialized: boolean;
  login: (username: string, password: string) => Promise<{ ok: boolean; error?: string; mustChangePassword?: boolean }>;
  logout: () => Promise<void>;
  changePasswordForced: (newPassword: string) => Promise<{ success: boolean; message: string }>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<{ success: boolean; message: string }>;
  hasPermission: (page: PageId) => boolean;
  refreshUser: () => Promise<void>;
}

const SESSION_COOKIE_NAME = 'sf_session';
const SESSION_TOKEN_COOKIE = 'sf_session_token';

let app: FirebaseApp;
let auth: Auth;
let db: Firestore;
let functions: Functions;

function initializeFirebase() {
  if (getApps().length === 0) {
    app = initializeApp(firebaseConfig);
  } else {
    app = getApps()[0];
  }
  auth = getAuth(app);
  db = getFirestore(app);
  functions = getFunctions(app, 'us-central1');
}

initializeFirebase();

function setCookie(name: string, value: string, days: number): void {
  const expires = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toUTCString();
  const isSecure = window.location.protocol === 'https:';
  document.cookie = `${name}=${value}; expires=${expires}; path=/; SameSite=Lax${isSecure ? '; Secure' : ''}`;
}

function deleteCookie(name: string): void {
  document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; SameSite=Lax`;
}

function getCookie(name: string): string | null {
  const value = `; ${document.cookie}`;
  const parts = value.split(`; ${name}=`);
  if (parts.length === 2) return parts.pop()?.split(';').shift() || null;
  return null;
}

async function loadUserDataFromFirestore(userId: string): Promise<SessionUser | null> {
  try {
    const userDoc = await getDoc(doc(db, 'system_users', userId));
    if (!userDoc.exists()) return null;
    
    const userData = userDoc.data();
    if (userData.status === 'معطل') return null;

    return {
      uid: userDoc.id,
      name: userData.name,
      username: userData.username,
      role: userData.role,
      groupId: userData.group_id || null,
      groupName: userData.group_name || '',
      permissions: (userData.permissions ?? []) as PageId[],
      status: userData.status,
      mustChangePassword: userData.must_change_password === true,
    };
  } catch (error) {
    console.error('Error loading user data:', error);
    return null;
  }
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [authInitialized, setAuthInitialized] = useState(false);

  const loadUserDataFromFirebase = useCallback(async (firebaseUser: User | null) => {
    if (firebaseUser) {
      const userData = await loadUserDataFromFirestore(firebaseUser.uid);
      setUser(userData);
    } else {
      setUser(null);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    let mounted = true;
    
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!mounted) return;
      
      await loadUserDataFromFirebase(firebaseUser);
      setAuthInitialized(true);
    });
    
    return () => {
      mounted = false;
    };
  }, []);

  const login = async (username: string, password: string): Promise<{ ok: boolean; error?: string; mustChangePassword?: boolean }> => {
    try {
      setLoading(true);
      
      // Step 1: Call Cloud Functions login
      const loginFn = httpsCallable(functions, 'login');
      const loginResult = await loginFn({ username, password });
      
      const { sessionToken, user: userData, expiresAt } = loginResult.data as {
        sessionToken: string;
        user: {
          uid: string;
          name: string;
          username: string;
          role: string;
          groupId: string | null;
          groupName: string;
          permissions: PageId[];
          status: string;
        };
        expiresAt: number;
      };
      
      if (!loginResult.data.success) {
        return { ok: false, error: loginResult.data.error || 'فشل تسجيل الدخول' };
      }

      // Step 2: Create custom token using session token
      const createCustomTokenFn = httpsCallable(functions, 'createCustomToken');
      const customTokenResult = await createCustomTokenFn({}, {
        headers: { Authorization: `Bearer ${sessionToken}` }
      });
      
      const { customToken } = customTokenResult.data as { customToken: string };
      
      // Step 3: Sign in with Firebase Auth using custom token
      const userCredential = await signInWithCustomToken(auth, customToken);
      console.log('Firebase Auth success with custom token, UID:', userCredential.user.uid);
      
      // Load user data from Firestore
      const userDataLoaded = await loadUserDataFromFirestore(userCredential.user.uid);
      if (!userDataLoaded) {
        await signOut(auth);
        return { ok: false, error: 'بيانات المستخدم غير موجودة أو الحساب معطل' };
      }
      
      // Store session token for Cloud Functions calls
      const sessionExpiryDays = Math.ceil((Date.now() - Date.now() + (expiresAt - Date.now())) / (1000 * 60 * 60 * 24));
      setCookie('sf_session_token', sessionToken, Math.max(1, sessionExpiryDays));
      
      setUser(userDataLoaded);
      setLoading(false);
      
      return { ok: true, mustChangePassword: userDataLoaded.mustChangePassword };
    } catch (error: any) {
      console.error('Login error:', error);
      setLoading(false);
      let errorMessage = 'حدث خطأ أثناء تسجيل الدخول';
      
      if (error.code === 'functions/unauthenticated' || error.code === 'auth/invalid-custom-token') {
        errorMessage = 'اسم المستخدم أو كلمة المرور غير صحيحة';
      } else if (error.code === 'functions/permission-denied') {
        errorMessage = 'هذا الحساب معطل حالياً';
      } else if (error.code === 'functions/resource-exhausted') {
        errorMessage = 'محاولات كثيرة، يرجى المحاولة لاحقاً';
      } else if (error.message?.includes('invalid-credential') || error.message?.includes('wrong-password')) {
        errorMessage = 'اسم المستخدم أو كلمة المرور غير صحيحة';
      } else if (error.message?.includes('user-disabled')) {
        errorMessage = 'هذا الحساب معطل حالياً';
      } else if (error.message?.includes('too-many-requests')) {
        errorMessage = 'محاولات كثيرة، يرجى المحاولة لاحقاً';
      }
      
      return { ok: false, error: errorMessage };
    }
  };

  const logout = async (): Promise<void> => {
    // Revoke session token on server
    const sessionToken = getCookie('sf_session_token');
    if (sessionToken) {
      try {
        const logoutFn = httpsCallable(functions, 'logout');
        await logoutFn({}, { headers: { Authorization: `Bearer ${sessionToken}` } });
      } catch (error) {
        console.warn('Failed to revoke session on server:', error);
      }
      deleteCookie('sf_session_token');
    }
    
    deleteCookie(SESSION_COOKIE_NAME);
    
    try {
      await signOut(auth);
    } catch (authError) {
      console.warn('Failed to sign out of Firebase Auth:', authError);
    }
    setUser(null);
  };

  const changePasswordForced = async (newPassword: string): Promise<{ success: boolean; message: string }> => {
    const currentUser = auth.currentUser;
    if (!currentUser) return { success: false, message: 'لا يوجد مستخدم مسجل دخول.' };
    if (newPassword.length < 8) {
      return { success: false, message: 'كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل.' };
    }
    
    try {
      // Update Firebase Auth password
      await currentUser.updatePassword(newPassword);
      
      // Update Firestore password hash and clear force change flag
      const { doc, updateDoc, serverTimestamp } = await import('firebase/firestore');
      const { hashPassword } = await import('../services/firestore');
      
      const newHash = await hashPassword(newPassword);
      await updateDoc(doc(db, 'system_users', currentUser.uid), {
        password_hash: newHash,
        must_change_password: false,
        updated_at: serverTimestamp(),
      });
      
      // Update local user state
      setUser(prev => prev ? { ...prev, mustChangePassword: false } : null);
      
      return { success: true, message: 'تم تغيير كلمة المرور بنجاح.' };
    } catch (error: any) {
      let message = 'فشل تغيير كلمة المرور';
      if (error.code === 'auth/weak-password') message = 'كلمة المرور الجديدة ضعيفة جداً';
      else if (error.code === 'auth/requires-recent-login') message = 'يرجى تسجيل الدخول مرة أخرى ثم المحاولة';
      return { success: false, message };
    }
  };

  const changePassword = async (currentPassword: string, newPassword: string): Promise<{ success: boolean; message: string }> => {
    const currentUser = auth.currentUser;
    if (!currentUser) return { success: false, message: 'لا يوجد مستخدم مسجل دخول.' };
    if (newPassword.length < 8) {
      return { success: false, message: 'كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل.' };
    }
    
    try {
      // Re-authenticate first using custom token flow would be complex
      // For now, use the password recovery function
      const { changePasswordWithCurrent } = await import('../services/passwordRecovery');
      const result = await changePasswordWithCurrent(currentPassword, newPassword);
      if (result.success) {
        await logout();
      }
      return result;
    } catch (error: any) {
      let message = 'فشل تغيير كلمة المرور';
      if (error.code === 'auth/wrong-password') message = 'كلمة المرور الحالية غير صحيحة';
      else if (error.code === 'auth/weak-password') message = 'كلمة المرور الجديدة ضعيفة جداً';
      return { success: false, message };
    }
  };

  const hasPermission = (page: PageId): boolean => {
    if (!user) return false;
    if (user.role === 'مدير الصندوق') return true;
    return user.permissions.includes(page);
  };

  const refreshUser = async (): Promise<void> => {
    const currentUser = auth.currentUser;
    if (currentUser) {
      const userData = await loadUserDataFromFirestore(currentUser.uid);
      setUser(userData);
    }
  };

  return (
    <AuthContext.Provider value={{
      user,
      loading,
      authInitialized,
      login,
      logout,
      changePasswordForced,
      changePassword,
      hasPermission,
      refreshUser,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}