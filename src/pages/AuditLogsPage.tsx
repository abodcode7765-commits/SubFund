import React, { useMemo, useState } from 'react';
import {
  Search,
  Filter,
  Clock,
  User,
  Shield,
  Trash2,
  Edit,
  Plus,
  Eye,
  ArrowUpDown,
  Loader2,
} from 'lucide-react';
import { AuditLog, PageId, SystemUser } from '../types';
import { PageHeader, StatCard, StatusIndicator } from '../components/ui/SharedUI';
import { formatCurrency, getTodayIsoDate } from '../utils/formatters';

const ACTION_LABELS: Record<string, string> = {
  login: 'تسجيل دخول',
  login_failed: 'فشل تسجيل دخول',
  logout: 'تسجيل خروج',
  user_created: 'إنشاء مستخدم',
  user_updated: 'تحديث مستخدم',
  user_disabled: 'تعطيل مستخدم',
  user_enabled: 'تفعيل مستخدم',
  password_changed: 'تغيير كلمة مرور',
  group_created: 'إنشاء مجموعة',
  group_updated: 'تحديث مجموعة',
  group_archived: 'أرشفة مجموعة',
  group_restored: 'استعادة مجموعة',
  group_deleted: 'حذف مجموعة',
  group_leader_changed: 'تغيير رئيس المجموعة',
  member_created: 'إضافة عضو',
  member_updated: 'تحديث عضو',
  member_archived: 'أرشفة عضو',
  member_restored: 'تفعيل عضو',
  member_moved: 'نقل عضو',
  member_batch_moved: 'نقل جماعي للأعضاء',
  member_imported: 'استيراد أعضاء رسميين',
  year_config_added: 'إضافة سنة مالية',
  year_config_updated: 'تحديث سنة مالية',
  subscription_updated: 'تحديث اشتراك',
  payment_created: 'تسجيل سداد',
  payment_updated: 'تحديث سداد',
  payment_recorded_atomic: 'تسجيل سداد موحد',
  dues_created: 'إنشاء مستحقات',
  expense_created: 'إضافة مصروف',
  expense_updated: 'تحديث مصروف',
  qitta_created: 'إنشاء قطة',
  qitta_payment_recorded: 'تسجيل دفعة قطة',
  marriage_aid_created: 'تسجيل معونة زواج',
  marriage_aid_disburse: 'اعتماد صرف معونة',
  settings_updated: 'تحديث إعدادات الصندوق',
  custom_claims_synced: 'مزامنة الصلاحيات المخصصة',
  first_admin_bootstrap: 'تهيئة مدير أول',
};

export function AuditLogsPage({
  auditLogs,
  currentUser,
  onNavigate,
}: {
  auditLogs: AuditLog[];
  currentUser: SystemUser;
  onNavigate: (page: PageId) => void;
}) {
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState<string>('all');
  const [performedByFilter, setPerformedByFilter] = useState<string>('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState(getTodayIsoDate());
  const [detailLog, setDetailLog] = useState<AuditLog | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return auditLogs.filter((log) => {
      const matchSearch =
        !q ||
        log.action.toLowerCase().includes(q) ||
        log.performedByName.toLowerCase().includes(q) ||
        (log.targetEntityId?.toLowerCase().includes(q) ?? false) ||
        JSON.stringify(log.details).toLowerCase().includes(q);
      const matchAction = actionFilter === 'all' || log.action === actionFilter;
      const matchPerformedBy =
        performedByFilter === 'all' || log.performedByUid === performedByFilter;
      const matchFromDate = !fromDate || (log.timestamp && new Date(log.timestamp) >= new Date(fromDate));
      const matchToDate = !toDate || (log.timestamp && new Date(log.timestamp) <= new Date(toDate));
      return matchSearch && matchAction && matchPerformedBy && matchFromDate && matchToDate;
    });
  }, [auditLogs, search, actionFilter, performedByFilter, fromDate, toDate]);

  const totalLogs = auditLogs.length;
  const uniqueActors = new Set(auditLogs.map((l) => l.performedByUid)).size;
  const uniqueActions = new Set(auditLogs.map((l) => l.action)).size;
  const todayLogs = auditLogs.filter((l) => {
    if (!l.timestamp) return false;
    const today = new Date();
    const logDate = new Date(l.timestamp);
    return (
      logDate.getFullYear() === today.getFullYear() &&
      logDate.getMonth() === today.getMonth() &&
      logDate.getDate() === today.getDate()
    );
  }).length;

  const allActions = useMemo(
    () => [...new Set(auditLogs.map((l) => l.action))].sort(),
    [auditLogs]
  );
  const allActors = useMemo(
    () =>
      [...new Set(auditLogs.map((l) => l.performedByUid))].map((uid) => {
        const log = auditLogs.find((l) => l.performedByUid === uid);
        return { uid, name: log?.performedByName ?? 'غير معروف', role: log?.performedByRole ?? 'غير معروف' };
      }),
    [auditLogs]
  );

  const formatTimestamp = (ts: any): string => {
    if (!ts) return '—';
    const date = ts.toDate ? ts.toDate() : new Date(ts);
    if (isNaN(date.getTime())) return '—';
    return date.toLocaleString('ar-SA', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
  };

  const getActionLabel = (action: string): string => {
    return ACTION_LABELS[action] ?? action;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="سجل التدقيق والعمليات"
        description="متابعة جميع العمليات الحساسة والتغييرات الإدارية في النظام مع تفاصيل المنفذ والوقت والكيان المتأثر."
        action={
          <button
            type="button"
            onClick={() => onNavigate('reports')}
            className="inline-flex items-center justify-center gap-2 h-10 px-3.5 rounded-xl bg-white border border-slate-200 hover:border-[#2878C8] text-[#172B45] text-xs font-semibold transition-colors cursor-pointer"
          >
            <span>تصدير التقرير</span>
          </button>
        }
      />

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="إجمالي العمليات المسجلة"
          value={`${totalLogs.toLocaleString()} عملية`}
          subtitle="منذ بداية التشغيل"
          icon={Shield}
          accent="royal"
        />
        <StatCard
          title="المنفذون الفريدون"
          value={`${uniqueActors} مستخدم`}
          subtitle="قاموا بعمليات في السجل"
          icon={User}
          accent="blue"
        />
        <StatCard
          title="أنواع العمليات"
          value={`${uniqueActions} نوع`}
          subtitle="مصنفة ومفهرسة"
          icon={Filter}
          accent="green"
        />
        <StatCard
          title="عمليات اليوم"
          value={`${todayLogs} عملية`}
          subtitle={`تاريخ ${getTodayIsoDate()}`}
          icon={Clock}
          accent="amber"
        />
      </div>

      {/* Search & Filters */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-[0_1px_3px_rgba(18,59,112,0.04)] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 no-print">
        <div className="relative sm:col-span-2">
          <Search className="w-4 h-4 text-[#748399] absolute right-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث في نوع العملية، اسم المنفذ، المعرف، أو التفاصيل..."
            className="w-full h-10 pr-10 pl-3 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:outline-none focus:border-[#2878C8]"
          />
        </div>
        <select
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm font-medium focus:outline-none focus:border-[#2878C8]"
        >
          <option value="all">جميع أنواع العمليات</option>
          {allActions.map((action) => (
            <option key={action} value={action}>
              {getActionLabel(action)}
            </option>
          ))}
        </select>
        <select
          value={performedByFilter}
          onChange={(e) => setPerformedByFilter(e.target.value)}
          className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm font-medium focus:outline-none focus:border-[#2878C8]"
        >
          <option value="all">جميع المنفذين</option>
          {allActors.map((actor) => (
            <option key={actor.uid} value={actor.uid}>
              {actor.name} ({actor.role})
            </option>
          ))}
        </select>
      </div>

      {/* Date Range Filters */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-[0_1px_3px_rgba(18,59,112,0.04)] grid grid-cols-1 sm:grid-cols-2 gap-3 no-print">
        <div>
          <label className="block text-[11px] font-bold text-[#748399] mb-1">من تاريخ</label>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-[#F8FAFC] text-xs sm:text-sm tabular-nums focus:outline-none focus:border-[#2878C8]"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold text-[#748399] mb-1">إلى تاريخ</label>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-[#F8FAFC] text-xs sm:text-sm tabular-nums focus:outline-none focus:border-[#2878C8]"
          />
        </div>
      </div>

      {/* Desktop Table */}
      <div className="hidden md:block bg-white rounded-xl border border-slate-200/80 shadow-[0_1px_3px_rgba(18,59,112,0.04)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-slate-200 text-xs font-bold text-[#748399]">
                <th className="py-3.5 px-4">الوقت</th>
                <th className="py-3.5 px-4">نوع العملية</th>
                <th className="py-3.5 px-4">المنفذ</th>
                <th className="py-3.5 px-4">الدور</th>
                <th className="py-3.5 px-4">الكيان المتأثر</th>
                <th className="py-3.5 px-4">المعرف</th>
                <th className="py-3.5 px-4">التفاصيل المختصرة</th>
                <th className="py-3.5 px-4 text-center">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-sm text-[#748399]">
                    لا توجد سجلات مطابقة لمعايير البحث.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#F8FAFC]">
                    <td className="py-3.5 px-4 whitespace-nowrap text-xs tabular-nums">
                      {formatTimestamp(log.timestamp)}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#EAF3FC] text-[#123B70]">
                        {getActionLabel(log.action)}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="font-semibold text-[#123B70]">{log.performedByName}</span>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap text-xs">
                      <StatusIndicator
                        label={log.performedByRole}
                        tone={
                          log.performedByRole === 'مدير الصندوق'
                            ? 'info'
                            : log.performedByRole === 'رئيس المجموعة'
                              ? 'warning'
                              : 'success'
                        }
                      />
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#748399]">{log.targetEntityType ?? '—'}</td>
                    <td className="py-3.5 px-4 text-xs tabular-nums font-mono">{log.targetEntityId ?? '—'}</td>
                    <td className="py-3.5 px-4 text-xs text-[#748399] max-w-xs truncate">
                      {JSON.stringify(log.details).slice(0, 80)}{JSON.stringify(log.details).length > 80 ? '...' : ''}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setDetailLog(log)}
                          title="عرض التفاصيل الكاملة"
                          className="p-2 rounded-lg text-[#2878C8] hover:bg-[#EAF3FC] transition-colors cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile Cards */}
      <div className="md:hidden space-y-3">
        {filteredLogs.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200/80 p-8 text-center text-sm text-[#748399]">
            لا توجد سجلات مطابقة لمعايير البحث.
          </div>
        ) : (
          filteredLogs.map((log) => (
            <div key={log.id} className="bg-white rounded-xl border border-slate-200/80 p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#EAF3FC] text-[#123B70]">
                      {getActionLabel(log.action)}
                    </span>
                    <span className="text-sm font-bold text-[#123B70] truncate block max-w-[200px]">
                      {log.performedByName}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#748399] tabular-nums">{formatTimestamp(log.timestamp)}</div>
                </div>
                <StatusIndicator
                  label={log.performedByRole}
                  tone={
                    log.performedByRole === 'مدير الصندوق'
                      ? 'info'
                      : log.performedByRole === 'رئيس المجموعة'
                        ? 'warning'
                        : 'success'
                  }
                />
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs p-2.5 rounded-lg bg-[#F8FAFC]">
                <div className="flex items-center justify-between">
                  <span className="text-[#748399]">الكيان:</span>
                  <span className="font-semibold text-[#172B45]">{log.targetEntityType ?? '—'}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#748399]">المعرف:</span>
                  <span className="font-mono tabular-nums">{log.targetEntityId ?? '—'}</span>
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setDetailLog(log)}
                  className="flex-1 h-9 rounded-lg bg-slate-100 text-[#172B45] text-xs font-bold cursor-pointer"
                >
                  عرض التفاصيل
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* View Audit Log Detail Modal */}
      {detailLog && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 transition-opacity"
          onClick={() => setDetailLog(null)}
        >
          <div
            className="bg-white rounded-2xl w-full max-w-2xl max-h-[80vh] overflow-hidden flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#EAF3FC] text-[#2878C8] flex items-center justify-center shrink-0">
                  <Shield className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-base font-bold text-[#172B45]">تفاصيل عملية التدقيق</div>
                  <div className="text-xs text-[#748399]">{getActionLabel(detailLog.action)}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetailLog(null)}
                className="p-2 rounded-lg text-[#748399] hover:bg-slate-100 hover:text-[#172B45] transition-colors cursor-pointer"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              <div className="grid grid-cols-2 gap-4 p-4 rounded-xl bg-[#F8FAFC] border border-slate-200/80">
                <div>
                  <div className="text-[11px] text-[#748399] mb-0.5">نوع العملية</div>
                  <div className="font-semibold text-[#123B70]">{getActionLabel(detailLog.action)}</div>
                </div>
                <div>
                  <div className="text-[11px] text-[#748399] mb-0.5">الوقت</div>
                  <div className="font-semibold text-[#172B45] tabular-nums">{formatTimestamp(detailLog.timestamp)}</div>
                </div>
                <div>
                  <div className="text-[11px] text-[#748399] mb-0.5">المنفذ</div>
                  <div className="font-semibold text-[#172B45]">{detailLog.performedByName}</div>
                </div>
                <div>
                  <div className="text-[11px] text-[#748399] mb-0.5">الدور</div>
                  <StatusIndicator
                    label={detailLog.performedByRole}
                    tone={
                      detailLog.performedByRole === 'مدير الصندوق'
                        ? 'info'
                        : detailLog.performedByRole === 'رئيس المجموعة'
                          ? 'warning'
                          : 'success'
                    }
                  />
                </div>
              </div>

              {detailLog.targetEntityType && (
                <div className="grid grid-cols-2 gap-4 p-4 rounded-xl bg-[#F8FAFC] border border-slate-200/80">
                  <div>
                    <div className="text-[11px] text-[#748399] mb-0.5">نوع الكيان المتأثر</div>
                    <div className="font-semibold text-[#172B45]">{detailLog.targetEntityType}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#748399] mb-0.5">معرف الكيان</div>
                    <div className="font-mono text-[#172B45] tabular-nums">{detailLog.targetEntityId}</div>
                  </div>
                </div>
              )}

              <div>
                <div className="text-xs font-bold text-[#172B45] mb-2">التفاصيل الكاملة</div>
                <pre className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-[10px] overflow-x-auto max-h-64 text-left">
                  {JSON.stringify(detailLog.details, null, 2)}
                </pre>
              </div>
            </div>

            <div className="px-5 py-4 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setDetailLog(null)}
                className="h-10 px-5 rounded-xl bg-[#2878C8] text-white text-xs font-bold cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}