import React, { useEffect, useState } from 'react';
import { useGlobalLoading } from '../contexts/GlobalLoadingContext';

export function GlobalLoadingOverlay() {
  const { isLoading, progress, hasCompletedInitialLoad } = useGlobalLoading();
  const [showContent, setShowContent] = useState(false);

  // منع الفلاش - يظهر بعد 100ms فقط إذا استمر التحميل
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (isLoading) {
      timer = setTimeout(() => setShowContent(true), 100);
    } else {
      setShowContent(false);
    }
    return () => clearTimeout(timer);
  }, [isLoading]);

  // لا نظهر أبداً إذا اكتمل التحميل الأولي - بعد hooks
  if (hasCompletedInitialLoad) return null;
  if (!showContent) return null;

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label="جاري تحميل البيانات"
    >
      <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200/80 shadow-[0_25px_50px_-12px_rgba(18,59,112,0.25)] animate-slide-up">
        <div className="p-5 space-y-4">
          <div className="text-center">
            <p className="text-sm font-semibold text-[#172B45]">جاري تحميل البيانات...</p>
          </div>
          
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#748399]">التقدم</span>
              <span className="text-[#2878C8] font-bold tabular-nums">{progress}%</span>
            </div>
            <div className="h-2 w-full bg-[#EAF3FC] rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#2878C8] to-[#123B70] rounded-full transition-all duration-300 ease-out"
                style={{ width: `${progress}%` }}
                role="progressbar"
                aria-valuenow={progress}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`تقدم التحميل: ${progress}%`}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}