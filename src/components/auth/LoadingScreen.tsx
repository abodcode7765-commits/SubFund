import React, { useEffect, useState } from 'react';
import { Loader2, WifiOff, Server, CheckCircle2, AlertCircle, RefreshCw } from 'lucide-react';
import { LogoMark } from '../ui/SharedUI';

export function LoadingScreen() {
  const [checks, setChecks] = useState<{
    internet: 'checking' | 'success' | 'error';
    firestore: 'checking' | 'success' | 'error';
    auth: 'checking' | 'success' | 'error';
  }>({
    internet: 'checking',
    firestore: 'checking',
    auth: 'checking',
  });
  const [retryCount, setRetryCount] = useState(0);

  const runChecks = async () => {
    setChecks({ internet: 'checking', firestore: 'checking', auth: 'checking' });

    // 1. Check internet connectivity - use a simple approach that doesn't trigger CORS
    let internetOk = false;
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);
      // Use a simple HEAD request to a CORS-friendly endpoint
      await fetch('https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js', { 
        method: 'HEAD',
        cache: 'no-cache',
        signal: controller.signal,
        mode: 'no-cors'
      });
      clearTimeout(timeoutId);
      internetOk = true;
    } catch {
      internetOk = false;
    }
    setChecks(prev => ({ ...prev, internet: internetOk ? 'success' : 'error' }));
    if (!internetOk) return;

    // 2. Check Firestore connectivity
    let firestoreOk = false;
    try {
      const { db } = await import('../../config/firebase');
      const { doc, getDoc } = await import('firebase/firestore');
      const testDoc = doc(db, 'fund_settings', 'default');
      await getDoc(testDoc);
      firestoreOk = true;
    } catch {
      firestoreOk = false;
    }
    setChecks(prev => ({ ...prev, firestore: firestoreOk ? 'success' : 'error' }));
    if (!firestoreOk) return;

    // 3. Check Auth state
    let authOk = false;
    try {
      const { auth } = await import('../../config/firebase');
      const { onAuthStateChanged } = await import('firebase/auth');
      
      await new Promise<void>((resolve) => {
        const unsubscribe = onAuthStateChanged(auth, () => {
          unsubscribe();
          resolve();
        });
        // Timeout after 3 seconds
        setTimeout(() => {
          unsubscribe();
          resolve();
        }, 3000);
      });
      authOk = true;
    } catch {
      authOk = false;
    }
    setChecks(prev => ({ ...prev, auth: authOk ? 'success' : 'error' }));
  };

  useEffect(() => {
    runChecks();
  }, [retryCount]);

  const allSuccess = checks.internet === 'success' && checks.firestore === 'success' && checks.auth === 'success';
  const hasError = checks.internet === 'error' || checks.firestore === 'error' || checks.auth === 'error';

  const CheckItem = ({ label, status }: { label: string; status: 'checking' | 'success' | 'error' }) => (
    <div className="flex items-center gap-3 text-sm">
      {status === 'checking' && (
        <Loader2 className="w-5 h-5 text-[#2878C8] animate-spin" />
      )}
      {status === 'success' && (
        <CheckCircle2 className="w-5 h-5 text-[#16A36A]" />
      )}
      {status === 'error' && (
        <AlertCircle className="w-5 h-5 text-[#DC5555]" />
      )}
      <span className={status === 'error' ? 'text-[#DC5555]' : 'text-[#172B45]'}>
        {label}
      </span>
    </div>
  );

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F5F7FA] px-4">
      <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200/90 p-8 shadow-[0_8px_30px_rgba(18,59,112,0.06)]">
        <div className="flex flex-col items-center text-center mb-8">
          <LogoMark size={64} />
          <h1 className="mt-4 text-xl font-bold text-[#172B45]">صندوق الإشراف</h1>
          <p className="mt-1 text-sm text-[#748399]">جاري التحقق من الاتصال والنظام...</p>
        </div>

        <div className="space-y-3 mb-6 p-4 rounded-xl bg-[#F8FAFC] border border-slate-200/80">
          <CheckItem label="التحقق من اتصال الإنترنت" status={checks.internet} />
          <CheckItem label="التحقق من الوصول إلى Firestore" status={checks.firestore} />
          <CheckItem label="التحقق من جلسة المصادقة" status={checks.auth} />
        </div>

        {allSuccess && (
          <div className="text-center text-[#16A36A] text-sm font-semibold mb-4">
            ✅ جميع الفحوصات نجحت — جاري الانتقال...
          </div>
        )}

        {hasError && (
          <div className="text-center">
            <p className="text-sm text-[#DC5555] mb-4">
              فشل التحقق من الاتصال. يرجى التأكد من اتصالك بالإنترنت والمحاولة مرة أخرى.
            </p>
            <button
              onClick={() => setRetryCount(c => c + 1)}
              className="w-full h-11 rounded-xl bg-[#2878C8] hover:bg-[#123B70] text-white text-sm font-semibold transition-colors cursor-pointer flex items-center justify-center gap-2"
            >
              <RefreshCw className="w-4 h-4" />
              <span>إعادة المحاولة</span>
            </button>
          </div>
        )}

        {!allSuccess && !hasError && (
          <div className="text-center text-xs text-[#748399]">
            قد تستغرق الفحوصات بضع ثوانٍ...
          </div>
        )}
      </div>
    </div>
  );
}