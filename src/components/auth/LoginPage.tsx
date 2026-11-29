import React, { useState } from 'react';
import { Eye, EyeOff, Lock, User, ArrowLeft, ShieldCheck, AlertCircle, Users, Layers, Loader2, Database, Key, RotateCcw, Info } from 'lucide-react';
import { LogoMark } from '../ui/SharedUI';
import { useAuth } from '../../contexts/AuthContext';
import { useNavigate, useLocation } from 'react-router-dom';

export function LoginPage() {
  const { login, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [username, setUsername] = useState('m.mohsen');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const from = (location.state as any)?.from?.pathname || '/dashboard';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    const result = await login(username.trim(), password);
    if (!result.ok) {
      setError(result.error || 'حدث خطأ في تسجيل الدخول');
      setIsLoading(false);
      return;
    }

    setIsLoading(false);
    navigate(from, { replace: true });
  };

  return (
    <>
      <div className="min-h-screen bg-[#F5F7FA] flex flex-col">
        <div className="flex-1 flex items-center justify-center px-4 py-6 sm:px-6 sm:py-8 lg:px-10">
          <div className="w-full max-w-5xl flex flex-col lg:flex-row items-center justify-center gap-8 lg:gap-12">
            {/* Login Form Section */}
            <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-8 shadow-[0_8px_30px_rgba(18,59,112,0.06)]">
              <div className="flex flex-col items-center text-center mb-6">
                <LogoMark size={54} />
                <h1 className="mt-4 text-xl sm:text-2xl font-bold text-[#172B45]">
                  مرحباً بك في صندوق الإشراف
                </h1>
                <p className="mt-1.5 text-xs sm:text-sm text-[#748399]">
                  نظام إدارة الصندوق العائلي – ذوي محسن
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                {error && (
                  <div className="error-message p-3 rounded-xl bg-[#DC5555]/10 border border-[#DC5555]/25 text-[#DC5555] text-xs font-semibold flex items-start gap-2" role="alert">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="login-username"
                    className="block text-sm font-semibold text-[#172B45] mb-1.5"
                  >
                    اسم المستخدم
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#748399] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="login-username"
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="أدخل اسم المستخدم"
                      disabled={isLoading || authLoading}
                      className="w-full h-11 pr-10 pl-4 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm text-[#172B45] focus:bg-white focus:outline-none focus:border-[#2878C8] focus:ring-2 focus:ring-[#2878C8]/15 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="block text-sm font-semibold text-[#172B45] mb-1.5"
                  >
                    كلمة المرور
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#748399] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="أدخل كلمة المرور"
                      disabled={isLoading || authLoading}
                      className="w-full h-11 pr-10 pl-11 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm text-[#172B45] focus:bg-white focus:outline-none focus:border-[#2878C8] focus:ring-2 focus:ring-[#2878C8]/15 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      disabled={isLoading || authLoading}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-[#748399] hover:text-[#172B45] p-3 disabled:opacity-50 disabled:cursor-not-allowed min-w-[44px] min-h-[44px] flex items-center justify-center"
                      aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                    >
                      {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading || authLoading}
                  className="w-full h-12 rounded-xl bg-[#2878C8] hover:bg-[#123B70] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isLoading || authLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>جاري الدخول...</span>
                    </>
                  ) : (
                    <>
                      <span>تسجيل الدخول</span>
                      <ArrowLeft className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>
            </div>

            {/* Section Divider */}
            <div
              className="w-full max-w-md h-px bg-slate-200/90 lg:w-px lg:h-auto lg:self-stretch lg:my-6"
              aria-hidden="true"
            />

            {/* Executive Info Section */}
            <div className="w-full max-w-md lg:max-w-sm flex flex-col gap-5 text-[#172B45]">
              <div>
                <h2 className="text-xl sm:text-2xl font-bold leading-snug text-[#123B70]">
                  إدارة مالية عائلية منظمة و شفافيه
                </h2>
                <p className="mt-2.5 text-xs sm:text-sm text-[#748399] leading-relaxed">
                  منصة إدارية متكاملة لمتابعة اشتراكات الأعضاء السنوية والشهرية، تنظيم المجموعات،
                  إدارة القطات ومعونة الزواج، وإصدار التقارير المالية الدقيقة.
                </p>
              </div>

              <footer className="border-t border-slate-200/80 bg-white/70 py-3.5 px-4 text-center text-xs text-[#748399]">
                جميع الحقوق محفوظة لصندوق الإشراف – ذوي محسن © 2026
              </footer>
            </div>
          </div>
        </div>

        {/* Page Footer */}
        <footer className="border-t border-slate-200/80 bg-white/70 py-3.5 px-4 text-center text-xs text-[#748399]">
          جميع الحقوق محفوظة لصندوق الإشراف – ذوي محسن © 2026
        </footer>
      </div>
    </>
  );
}