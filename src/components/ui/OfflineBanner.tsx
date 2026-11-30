import React, { useEffect, useState } from 'react';
import { WifiOff, Wifi } from 'lucide-react';

export function OfflineBanner() {
  const [isOnline, setIsOnline] = useState(true);
  const [showBanner, setShowBanner] = useState(false);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setShowBanner(false);
    };

    const handleOffline = () => {
      setIsOnline(false);
      setShowBanner(true);
    };

    // Set initial state
    setIsOnline(navigator.onLine);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Check connectivity every 5 seconds
    const interval = setInterval(async () => {
      try {
        const response = await fetch('/favicon.ico', { method: 'HEAD', cache: 'no-cache' });
        if (!response.ok) {
          if (isOnline) handleOffline();
        } else {
          if (!isOnline) handleOnline();
        }
      } catch {
        if (isOnline) handleOffline();
      }
    }, 5000);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(interval);
    };
  }, [isOnline]);

  if (!showBanner) return null;

  return (
    <div
      className="fixed top-0 left-0 right-0 z-[100] flex items-center justify-center gap-3 px-4 py-3.5 bg-[#123B70]/95 backdrop-blur-sm border-b border-[#2878C8]/50 animate-slide-down"
      role="alert"
      aria-live="assertive"
    >
      <div className="flex items-center gap-2 flex-1 min-w-0">
        <div className="flex items-center justify-center w-8 h-8 rounded-full bg-white/20 shrink-0">
          <WifiOff className="w-5 h-5 text-white" aria-hidden="true" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-white font-semibold text-sm truncate">لا يوجد اتصال بالإنترنت</p>
          <p className="text-white/80 text-xs truncate">جاري محاولة إعادة الاتصال... ستتم المزامنة تلقائياً عند عودة الاتصال</p>
        </div>
        <div className="flex items-center justify-center w-8 h-8 rounded-full bg-white/20 shrink-0 animate-pulse">
          <Wifi className="w-5 h-5 text-white/80" aria-hidden="true" />
        </div>
      </div>
      <style jsx>{`
        @keyframes slide-down {
          from { transform: translateY(-100%); opacity: 0; }
          to { transform: translateY(0); opacity: 1; }
        }
        .animate-slide-down {
          animation: slide-down 0.3s ease-out forwards;
        }
      `}</style>
    </div>
  );
}