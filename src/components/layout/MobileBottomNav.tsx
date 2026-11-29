import React from 'react';
import {
  LayoutDashboard,
  Users,
  CalendarCheck,
  ReceiptText,
  Coins,
  Menu,
  BookOpen,
  AlertOctagon,
  HeartHandshake,
  Wallet,
  FileBarChart2,
  Shield,
  Settings,
  Layers,
} from 'lucide-react';
import { PageId } from '../../types';

const ALL_NAV_ITEMS: { id: PageId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'الرئيسية', icon: LayoutDashboard },
  { id: 'members', label: 'الأعضاء', icon: Users },
  { id: 'groups', label: 'المجموعات', icon: Layers },
  { id: 'subscriptions', label: 'الاشتراكات', icon: CalendarCheck },
  { id: 'payments', label: 'السداد', icon: ReceiptText },
  { id: 'overdue', label: 'المتأخرات', icon: AlertOctagon },
  { id: 'qittat', label: 'القطات', icon: Coins },
  { id: 'marriage-aid', label: 'معونة الزواج', icon: HeartHandshake },
  { id: 'expenses', label: 'المصروفات', icon: Wallet },
  { id: 'reports', label: 'التقارير', icon: FileBarChart2 },
  { id: 'audit-logs', label: 'سجل التدقيق', icon: Shield },
  { id: 'settings', label: 'الإعدادات', icon: Settings },
  { id: 'cash-transactions', label: 'الحركات النقدية', icon: BookOpen },
];

export function MobileBottomNav({
  activePage,
  allowedPages,
  onNavigate,
  onOpenMenu,
}: {
  activePage: PageId;
  allowedPages: PageId[];
  onNavigate: (page: PageId) => void;
  onOpenMenu: () => void;
}) {
  const items = ALL_NAV_ITEMS.filter((c) => allowedPages.includes(c.id));

  // Always show nav for authenticated users - at minimum show dashboard + menu
  const displayItems = items.length > 0 ? items : [{ id: 'dashboard', label: 'الرئيسية', icon: LayoutDashboard }];

  return (
    <nav
      data-testid="mobile-bottom-nav"
      className="lg:hidden fixed bottom-0 right-0 left-0 z-40 h-14 bg-white border-t border-slate-200 px-1 no-print"
      aria-label="التنقل السريع"
    >
      <div className="h-full flex items-center justify-between overflow-x-auto pb-1 pr-2 -ml-1 scrollbar-hide" role="tablist">
        {displayItems.map((item) => {
          const Icon = item.icon;
          const active = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              aria-label={item.label}
              onClick={() => onNavigate(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                active ? 'text-[#2878C8] bg-[#EAF3FC]' : 'text-[#748399] hover:bg-[#F5F7FA]'
              }`}
              style={{ minHeight: '44px', minWidth: '56px' }}
            >
              <Icon className="w-5 h-5 shrink-0" />
              <span className="text-[10px] font-semibold truncate max-w-[60px]">
                {item.label}
              </span>
            </button>
          );
        })}
        <button
          type="button"
          role="tab"
          aria-label="القائمة الكاملة"
          onClick={onOpenMenu}
          className="flex flex-col items-center justify-center gap-0.5 px-3 py-1.5 rounded-lg text-[#748399] hover:bg-[#F5F7FA] transition-colors whitespace-nowrap shrink-0"
          style={{ minHeight: '44px', minWidth: '56px' }}
        >
          <Menu className="w-5 h-5 shrink-0" />
          <span className="text-[10px] font-semibold">القائمة</span>
        </button>
      </div>
    </nav>
  );
}
