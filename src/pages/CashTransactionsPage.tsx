import React, { useMemo, useState, useEffect } from 'react';
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  Search,
  Filter,
  Eye,
  FileSpreadsheet,
  FileText,
  Printer,
  Loader2,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  BookOpen,
} from 'lucide-react';
import { CashTransaction, CashTransactionCategory, CashTransactionDirection, SystemUser, PageId } from '../types';
import { Modal, PageHeader, StatCard, StatusIndicator } from '../components/ui/SharedUI';
import {
  addCurrency,
  formatCurrency,
  fromHalalas,
  getTodayIsoDate,
  subtractCurrency,
  toHalalas,
} from '../utils/formatters';
import { firestoreService } from '../services/firestore';

const DIRECTIONS: { value: CashTransactionDirection; label: string }[] = [
  { value: 'income', label: 'داخل (إيراد)' },
  { value: 'expense', label: 'خارج (مصروف)' },
];

const CATEGORIES: { value: CashTransactionCategory; label: string }[] = [
  { value: 'subscription', label: 'اشتراكات' },
  { value: 'general_expense', label: 'مصروفات عامة' },
  { value: 'marriage_aid', label: 'معونة زواج' },
  { value: 'qitta', label: 'قطات' },
  { value: 'other', label: 'أخرى' },
];

const categoryLabels: Record<string, string> = {
  subscription: 'اشتراكات',
  general_expense: 'مصروفات عامة',
  marriage_aid: 'معونة زواج',
  qitta: 'قطات',
  other: 'أخرى',
};

const directionLabels: Record<CashTransactionDirection, string> = {
  income: 'داخل',
  expense: 'خارج',
};

const sourceTypeLabels: Record<string, string> = {
  subscription: 'سداد اشتراك',
  general_expense: 'مصروف',
  marriage_aid: 'معونة زواج',
  qitta: 'قطة',
  other: 'أخرى',
};

function getCategoryLabel(cat: string): string {
  return categoryLabels[cat] ?? cat;
}

function getSourceTypeLabel(src: string): string {
  return sourceTypeLabels[src] ?? src;
}

export function CashTransactionsPage({
  currentUser,
  onNavigate,
}: {
  currentUser: SystemUser;
  onNavigate: (page: PageId) => void;
}) {
  const [transactions, setTransactions] = useState<CashTransaction[]>([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const pageSize = 50;
  const [totalCount, setTotalCount] = useState(0);

  const [search, setSearch] = useState('');
  const [yearFilter, setYearFilter] = useState<number | 'all'>('all');
  const [directionFilter, setDirectionFilter] = useState<'all' | CashTransactionDirection>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | CashTransactionCategory>('all');
  const [memberFilter, setMemberFilter] = useState<string>('all');
  const [groupFilter, setGroupFilter] = useState<string>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState(getTodayIsoDate());

  const [detailTransaction, setDetailTransaction] = useState<CashTransaction | null>(null);
  const [balanceData, setBalanceData] = useState<any>(null);

  useEffect(() => {
    loadTransactions();
    loadBalance();
  }, [page, yearFilter, directionFilter, categoryFilter, memberFilter, groupFilter, dateFrom, dateTo]);

  const loadTransactions = async () => {
    setLoading(true);
    try {
      const filters: any = { limit: pageSize };
      if (yearFilter !== 'all') filters.year = yearFilter;
      if (directionFilter !== 'all') filters.direction = directionFilter;
      if (categoryFilter !== 'all') filters.category = categoryFilter;
      if (memberFilter !== 'all') filters.memberId = memberFilter;
      if (groupFilter !== 'all') filters.groupId = groupFilter;
      if (dateFrom) filters.dateFrom = dateFrom;
      if (dateTo) filters.dateTo = dateTo;

      const data = await firestoreService.listCashTransactions(filters);
      // Transform snake_case Firestore fields to camelCase
      const transformed = data.map((tx: any) => ({
        ...tx,
        sourceId: tx.source_id ?? tx.sourceId,
        memberName: tx.member_name ?? tx.memberName,
        groupName: tx.group_name ?? tx.groupName,
        sourceType: tx.source_type ?? tx.sourceType,
        recordedBy: tx.recorded_by ?? tx.recordedBy,
        idempotencyKey: tx.idempotency_key ?? tx.idempotencyKey,
        amountHalalas: tx.amountHalalas ?? toHalalas(tx.amount),
        createdAt: tx.createdAt ?? tx.created_at,
        runningBalanceHalalas: tx.running_balance_halalas ?? tx.runningBalanceHalalas,
      }));
      setTransactions(transformed);
      setTotalCount(transformed.length);
    } catch (error) {
      console.error('Error loading cash transactions:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadBalance = async () => {
    try {
      const data = await firestoreService.getFundBalance();
      setBalanceData(data);
    } catch (error) {
      console.error('Error loading balance:', error);
    }
  };

  const filteredTransactions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((tx) => {
      const matchSearch =
        !q ||
        tx.description?.toLowerCase().includes(q) ||
        tx.sourceId?.toLowerCase().includes(q) ||
        tx.memberName?.toLowerCase().includes(q) ||
        tx.notes?.toLowerCase().includes(q);
      return matchSearch;
    });
  }, [transactions, search]);

  const totalIncome = useMemo(
    () => addCurrency(...filteredTransactions.filter((t) => t.direction === 'income').map((t) => t.amount)),
    [filteredTransactions]
  );
  const totalExpense = useMemo(
    () => addCurrency(...filteredTransactions.filter((t) => t.direction === 'expense').map((t) => t.amount)),
    [filteredTransactions]
  );
  const netFlow = subtractCurrency(totalIncome, totalExpense);

  const YEAR_LABEL = 'السنة';
  const NO_MEMBER = '\u2014';

  const renderMobileCard = (tx: CashTransaction): React.ReactElement => (
    <div key={tx.id} className="space-y-2.5">
      <div className="flex items-center justify-between">
        <StatusIndicator
          label={directionLabels[tx.direction]}
          tone={tx.direction === 'income' ? 'success' : 'danger'}
        />
        <span className={`font-bold tabular-nums ${tx.direction === 'income' ? 'text-[#16A36A]' : 'text-[#DC5555]'}`}>
          {tx.direction === 'income' ? '+' : '-'}{formatCurrency(tx.amount)}
        </span>
      </div>
      <div className="text-sm font-bold text-[#172B45]">{tx.description}</div>
      <div className="grid grid-cols-3 gap-2 p-2.5 rounded-lg bg-[#F8FAFC] text-[11px] tabular-nums">
        <div>
          <div className="text-[#748399]">الرصيد الجاري</div>
          <div className="font-bold text-[#123B70]">{formatCurrency(fromHalalas(tx.runningBalanceHalalas ?? 0))}</div>
        </div>
        <div>
          <div className="text-[#748399]">{getCategoryLabel(tx.category)}</div>
          <div className="font-bold">{tx.date}</div>
        </div>
        <div>
          <div className="text-[#748399]">{YEAR_LABEL}</div>
          <div className="font-bold">{tx.year}</div>
        </div>
      </div>
      <div className="flex items-center justify-between text-[11px] text-[#748399]">
        <span>{tx.memberName ?? NO_MEMBER}</span>
        <span>{getSourceTypeLabel(tx.sourceType)}</span>
      </div>
      <button
        type="button"
        onClick={() => setDetailTransaction(tx)}
        className="w-full h-9 rounded-lg bg-[#EAF3FC] text-[#123B70] text-xs font-bold cursor-pointer"
      >
        التفاصيل
      </button>
    </div>
  );

  const renderTableRow = (tx: CashTransaction): React.ReactElement => (
    <tr key={tx.id} className="hover:bg-[#F8FAFC]">
      <td className="py-3.5 px-4 whitespace-nowrap">
        <StatusIndicator
          label={directionLabels[tx.direction]}
          tone={tx.direction === 'income' ? 'success' : 'danger'}
        />
      </td>
      <td className="py-3.5 px-4 text-xs text-[#172B45] whitespace-nowrap">
        {getCategoryLabel(tx.category)}
      </td>
      <td className="py-3.5 px-4 text-xs text-[#172B45] max-w-[200px] truncate" title={tx.description}>
        {tx.description}
      </td>
      <td className="py-3.5 px-4 font-bold tabular-nums whitespace-nowrap">
        <span className={tx.direction === 'income' ? 'text-[#16A36A]' : 'text-[#DC5555]'}>
          {tx.direction === 'income' ? '+' : '-'}{formatCurrency(tx.amount)}
        </span>
      </td>
      <td className="py-3.5 px-4 text-xs font-semibold tabular-nums whitespace-nowrap">
        {formatCurrency(fromHalalas(tx.runningBalanceHalalas ?? 0))}
      </td>
      <td className="py-3.5 px-4 text-xs text-[#748399] tabular-nums whitespace-nowrap">
        {tx.date}
      </td>
      <td className="py-3.5 px-4 text-xs font-bold tabular-nums whitespace-nowrap">
        {tx.year}
      </td>
      <td className="py-3.5 px-4 text-xs text-[#748399] whitespace-nowrap">
        {tx.memberName ?? '\u2014'}
        {tx.groupName && <span className="block text-[11px]">{tx.groupName}</span>}
      </td>
      <td className="py-3.5 px-4 text-xs text-[#748399] whitespace-nowrap">
        <div>{getSourceTypeLabel(tx.sourceType)}</div>
        <div className="font-mono text-[10px] opacity-70">{tx.sourceId?.slice(0, 20)}</div>
      </td>
      <td className="py-3.5 px-4 whitespace-nowrap">
        <button
          type="button"
          onClick={() => setDetailTransaction(tx)}
          title="عرض التفاصيل"
          className="p-2 rounded-lg text-[#2878C8] hover:bg-[#EAF3FC] transition-colors cursor-pointer"
        >
          <Eye className="w-4 h-4" />
        </button>
      </td>
    </tr>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="دفتر الحركات النقدية الموحد"
        description="سجل مركزي لجميع الأموال الداخلة والخارجة من الصندوق، مربوط بكل عملية مصدرية."
        action={
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center justify-center gap-1.5 h-10 px-3 rounded-xl bg-white border border-slate-200 hover:border-[#2878C8] text-[#172B45] text-xs font-semibold transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4 text-[#2878C8] shrink-0" />
              <span className="truncate">طباعة</span>
            </button>
            <button
              type="button"
              className="inline-flex items-center justify-center gap-1.5 h-10 px-3 rounded-xl bg-[#16A36A] hover:bg-[#128a59] text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4 shrink-0" />
              <span className="truncate">تصدير Excel</span>
            </button>
          </div>
        }
      />

      {/* Balance Summary Cards */}
      {balanceData && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard
            title="الرصيد الحالي"
            value={formatCurrency(balanceData.current_balance)}
            subtitle="وفق آخر حركة نقدية"
            icon={Wallet}
            accent={balanceData.current_balance >= 0 ? 'green' : 'red'}
          />
          <StatCard
            title="إجمالي الإيرادات"
            value={formatCurrency(balanceData.total_income)}
            subtitle="كافة الأموال الداخلة"
            icon={TrendingUp}
            accent="green"
          />
          <StatCard
            title="إجمالي المصروفات"
            value={formatCurrency(balanceData.total_expense)}
            subtitle="كافة الأموال الخارجة"
            icon={TrendingDown}
            accent="red"
          />
          <StatCard
            title="الصافي"
            value={formatCurrency(balanceData.net)}
            subtitle="الإيرادات ناقص المصروفات"
            icon={Wallet}
            accent={balanceData.net >= 0 ? 'green' : 'red'}
          />
        </div>
      )}

      {/* Filters Toolbar */}
      <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-[0_1px_3px_rgba(18,59,112,0.04)] space-y-3">
        <div className="flex items-center gap-2 text-sm font-bold text-[#123B70]">
          <Filter className="w-4 h-4 text-[#2878C8]" />
          <span>البحث والتصفية</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-8 gap-3">
          <div className="relative lg:col-span-3">
            <Search className="w-4 h-4 text-[#748399] absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث بالوصف، رقم العملية، العضو، الملاحظات..."
              className="w-full h-10 pr-10 pl-3 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:outline-none focus:border-[#2878C8]"
            />
          </div>

          <select
            value={yearFilter}
            onChange={(e) => { setYearFilter(e.target.value === 'all' ? 'all' : Number(e.target.value)); setPage(1); }}
            className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm font-medium focus:outline-none focus:border-[#2878C8]"
          >
            <option value="all">جميع السنوات</option>
            {Array.from({ length: 10 }, (_, i) => 2020 + i).map((y) => (
              <option key={y} value={y}>سنة {y}</option>
            ))}
          </select>

          <select
            value={directionFilter}
            onChange={(e) => { setDirectionFilter(e.target.value as 'all' | CashTransactionDirection); setPage(1); }}
            className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm font-medium focus:outline-none focus:border-[#2878C8]"
          >
            <option value="all">نوع الحركة</option>
            <option value="income">داخل (إيراد)</option>
            <option value="expense">خارج (مصروف)</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => { setCategoryFilter(e.target.value as 'all' | CashTransactionCategory); setPage(1); }}
            className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm font-medium focus:outline-none focus:border-[#2878C8]"
          >
            <option value="all">التصنيف</option>
            {CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>{c.label}</option>
            ))}
          </select>

          <input
            type="date"
            value={dateFrom}
            onChange={(e) => { setDateFrom(e.target.value); setPage(1); }}
            className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm tabular-nums focus:outline-none focus:border-[#2878C8]"
            placeholder="من تاريخ"
          />
          <input
            type="date"
            value={dateTo}
            onChange={(e) => { setDateTo(e.target.value); setPage(1); }}
            className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm tabular-nums focus:outline-none focus:border-[#2878C8]"
            placeholder="إلى تاريخ"
          />
        </div>

        {/* Filtered Summary */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
          <div className="p-3 rounded-xl bg-[#EAF3FC] border border-[#4A90D9]/30 flex flex-col justify-between">
            <div className="text-[11px] text-[#123B70]">إجمالي الداخل (مصفى)</div>
            <div className="text-base font-bold text-[#16A36A] mt-1 tabular-nums">{formatCurrency(totalIncome)}</div>
          </div>
          <div className="p-3 rounded-xl bg-[#FDF2F2] border border-[#DC5555]/30 flex flex-col justify-between">
            <div className="text-[11px] text-[#DC5555]">إجمالي الخارج (مصفى)</div>
            <div className="text-base font-bold text-[#DC5555] mt-1 tabular-nums">{formatCurrency(totalExpense)}</div>
          </div>
          <div className="p-3 rounded-xl bg-[#F8FAFC] border border-slate-200/80 flex flex-col justify-between">
            <div className="text-[11px] text-[#748399]">الصافي (مصفى)</div>
            <div className={`text-base font-bold mt-1 tabular-nums ${netFlow >= 0 ? 'text-[#16A36A]' : 'text-[#DC5555]'}`}>{formatCurrency(netFlow)}</div>
          </div>
        </div>
      </div>

      {/* Transactions Table */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-[0_1px_3px_rgba(18,59,112,0.04)] overflow-hidden">
        {loading ? (
          <div className="p-8 text-center">
            <Loader2 className="w-8 h-8 animate-spin text-[#2878C8] mx-auto mb-2" />
            <p className="text-sm text-[#748399]">جاري تحميل الحركات النقدية...</p>
          </div>
        ) : filteredTransactions.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#748399]">
            لا توجد حركات نقدية مطابقة للتصفية الحالية.
          </div>
        ) : (
          <div>
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-right border-collapse">
                <thead>
                  <tr className="bg-[#F8FAFC] border-b border-slate-200 text-xs font-bold text-[#748399]">
                    <th className="py-3.5 px-4">النوع</th>
                    <th className="py-3.5 px-4">التصنيف</th>
                    <th className="py-3.5 px-4">الوصف / المصدر</th>
                    <th className="py-3.5 px-4">المبلغ</th>
                    <th className="py-3.5 px-4">الرصيد الجاري</th>
                    <th className="py-3.5 px-4">التاريخ</th>
                    <th className="py-3.5 px-4">السنة</th>
                    <th className="py-3.5 px-4">العضو / المجموعة</th>
                    <th className="py-3.5 px-4">العملية الأصلية</th>
                    <th className="py-3.5 px-4 text-center">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredTransactions.map(renderTableRow)}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="sm:hidden divide-y divide-slate-100 p-4">
              {filteredTransactions.map(renderMobileCard)}
            </div>

            {/* Pagination */}
            <div className="px-4 py-3 border-t border-slate-100 flex items-center justify-between">
              <span className="text-xs text-[#748399]">
                إظهار {filteredTransactions.length} من {totalCount} حركة
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="h-9 px-3 rounded-lg border border-slate-200 text-sm font-semibold disabled:opacity-50 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <span className="text-sm font-bold text-[#172B45] w-10 text-center">{page}</span>
                <button
                  type="button"
                  onClick={() => setPage((p) => p + 1)}
                  disabled={filteredTransactions.length < pageSize}
                  className="h-9 px-3 rounded-lg border border-slate-200 text-sm font-semibold disabled:opacity-50 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Detail Modal */}
      <Modal
        isOpen={Boolean(detailTransaction)}
        onClose={() => setDetailTransaction(null)}
        title="تفاصيل الحركة النقدية"
        subtitle={detailTransaction?.description}
        size="md"
      >
        {detailTransaction && (
          <div className="space-y-4 text-xs">
            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200/80 space-y-2.5">
              <div className="flex justify-between">
                <span className="text-[#748399]">النوع:</span>
                <StatusIndicator
                  label={directionLabels[detailTransaction.direction]}
                  tone={detailTransaction.direction === 'income' ? 'success' : 'danger'}
                />
              </div>
              <div className="flex justify-between">
                <span className="text-[#748399]">التصنيف:</span>
                <strong>{getCategoryLabel(detailTransaction.category)}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#748399]">المبلغ:</span>
                <strong className={`tabular-nums ${detailTransaction.direction === 'income' ? 'text-[#16A36A]' : 'text-[#DC5555]'}`}>
                  {detailTransaction.direction === 'income' ? '+' : '-'}{formatCurrency(detailTransaction.amount)}
                </strong>
              </div>
               <div className="flex justify-between">
                 <span className="text-[#748399]">الرصيد الجاري بعد الحركة:</span>
                 <strong className="tabular-nums">{formatCurrency(fromHalalas(detailTransaction.runningBalanceHalalas ?? 0))}</strong>
               </div>
              <div className="flex justify-between">
                <span className="text-[#748399]">التاريخ:</span>
                <strong className="tabular-nums">{detailTransaction.date}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#748399]">السنة المالية:</span>
                <strong className="tabular-nums">{detailTransaction.year}</strong>
              </div>
               <div className="flex justify-between">
                 <span className="text-[#748399]">العملية الأصلية:</span>
                 <strong>{getSourceTypeLabel(detailTransaction.sourceType)}</strong>
               </div>
               <div className="flex justify-between">
                 <span className="text-[#748399]">معرف العملية:</span>
                 <strong className="font-mono text-[10px]">{detailTransaction.sourceId}</strong>
               </div>
               {detailTransaction.memberName && (
                 <div className="flex justify-between">
                   <span className="text-[#748399]">العضو:</span>
                   <strong>{detailTransaction.memberName}</strong>
                 </div>
               )}
               {detailTransaction.groupName && (
                 <div className="flex justify-between">
                   <span className="text-[#748399]">المجموعة:</span>
                   <strong>{detailTransaction.groupName}</strong>
                 </div>
               )}
               {detailTransaction.recordedBy && (
                 <div className="flex justify-between">
                   <span className="text-[#748399]">مسجل بواسطة:</span>
                   <strong>{detailTransaction.recordedBy}</strong>
                 </div>
               )}
               <div className="flex justify-between">
                 <span className="text-[#748399]">مفتاح منع التكرار:</span>
                 <strong className="font-mono text-[10px] text-[#748399]">{detailTransaction.idempotencyKey}</strong>
               </div>
            </div>

            {detailTransaction.notes && (
              <div>
                <div className="text-xs font-bold text-[#172B45] mb-1">ملاحظات:</div>
                <p className="p-3 rounded-xl border border-slate-200 text-[#748399] leading-relaxed">
                  {detailTransaction.notes}
                </p>
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setDetailTransaction(null)}
                className="h-10 px-5 rounded-xl bg-[#2878C8] text-white font-bold cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}