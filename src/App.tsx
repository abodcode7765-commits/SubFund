/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import { Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { useAuth, AuthProvider } from './contexts/AuthContext';
import { firestoreService } from './services/firestore';
import { LoadingScreen } from './components/auth/LoadingScreen';
import { LoginPage } from './components/auth/LoginPage';
import { ProtectedRoute, PublicRoute } from './components/auth/ProtectedRoute';
import { Sidebar } from './components/layout/Sidebar';
import { Topbar } from './components/layout/Topbar';
import { MobileBottomNav } from './components/layout/MobileBottomNav';
import { ToastBanner } from './components/ui/SharedUI';
import { OfflineBanner } from './components/ui/OfflineBanner';
import { DashboardPage } from './pages/DashboardPage';
import { MembersPage } from './pages/MembersPage';
import { GroupsPage } from './pages/GroupsPage';
import { SubscriptionsPage } from './pages/SubscriptionsPage';
import { PaymentsPage } from './pages/PaymentsPage';
import { OverduePage } from './pages/OverduePage';
import { QittatPage } from './pages/QittatPage';
import { MarriageAidPage } from './pages/MarriageAidPage';
import { ExpensesPage } from './pages/ExpensesPage';
import { ReportsPage } from './pages/ReportsPage';
import { UsersPage } from './pages/UsersPage';
import { SettingsPage } from './pages/SettingsPage';
import { AuditLogsPage } from './pages/AuditLogsPage';
import { CashTransactionsPage } from './pages/CashTransactionsPage';
import { createHandlers } from './handlers';
import {
  Due,
  CashTransaction,
  Expense,
  FundSettings,
  Group,
  MarriageAid,
  Member,
  MemberDirectoryEntry,
  MemberYearSubscription,
  MonthCellStatus,
  PageId,
  PaymentRecord,
  Qitta,
  QittaParticipantStatus,
  SystemUser,
  YearConfig,
  AuditLog,
} from './types';

function AppContent() {
  const { user, loading, logout, hasPermission, refreshUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [members, setMembers] = useState<Member[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [yearConfigs, setYearConfigs] = useState<YearConfig[]>([]);
  const [subscriptions, setSubscriptions] = useState<MemberYearSubscription[]>([]);
  const [dues, setDues] = useState<Due[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [qittat, setQittat] = useState<Qitta[]>([]);
  const [marriageAids, setMarriageAids] = useState<MarriageAid[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [cashTransactions, setCashTransactions] = useState<CashTransaction[]>([]);
  const [settings, setSettings] = useState<FundSettings>({
    fundName: 'صندوق الإشراف',
    subName: 'ذوي محسن',
    currency: 'ر.س',
    city: 'الرياض',
    notifyOnPayment: true,
    notifyOnOverdue: true,
    notifyOnMarriageAid: true,
    monthlyReminderDay: 25,
    compactTables: false,
  });
  const [usersList, setUsersList] = useState<SystemUser[]>([]);
  const [memberDirectory, setMemberDirectory] = useState<MemberDirectoryEntry[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  const [activePage, setActivePage] = useState<PageId>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);

  const [toast, setToast] = useState<{
    id: number;
    message: string;
    type: 'success' | 'info' | 'warning';
  } | null>(null);

  const [dataLoaded, setDataLoaded] = useState(false);
  const [connectivityChecked, setConnectivityChecked] = useState(false);

  const notify = (message: string, type: 'success' | 'info' | 'warning' = 'success') => {
    const id = Date.now();
    setToast({ id, message, type });
    setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 3500);
  };

  const loadAllData = useCallback(async () => {
    if (!user) return;
    try {
      const [m, g, yc, subs, d, p, e, q, ma, ct, s, u, md, al] = await Promise.all([
        firestoreService.listMembers(user.role === 'رئيس المجموعة' && user.groupId ? { groupId: user.groupId } : {}),
        firestoreService.listGroups(),
        firestoreService.listYearConfigs(),
        firestoreService.listSubscriptions(),
        firestoreService.listDues(),
        firestoreService.listPayments(),
        firestoreService.listExpenses(),
        firestoreService.listQittat(),
        firestoreService.listMarriageAids(),
        firestoreService.listCashTransactions(),
        firestoreService.getSettings(),
        firestoreService.listUsers(),
        firestoreService.listMemberDirectory(),
        firestoreService.listAuditLogs({ limit: 1000 }),
      ]);
      setMembers(m);
      setGroups(g);
      setYearConfigs(yc);
      setSubscriptions(subs);
      setDues(d);
      setPayments(p);
      setExpenses(e);
      setCashTransactions(ct);
      setQittat(q);
      setMarriageAids(ma);
      setSettings(s);
      setUsersList(u);
      setMemberDirectory(md);
      setAuditLogs(al);
      setDataLoaded(true);
    } catch (error) {
      console.error('Error loading data:', error);
      notify('فشل تحميل البيانات', 'warning');
    }
  }, [user, notify]);

  useEffect(() => {
    if (user && !dataLoaded) {
      loadAllData();
    }
  }, [user, dataLoaded, loadAllData]);

  const handlers = createHandlers({
    members,
    setMembers,
    groups,
    setGroups,
    yearConfigs,
    setYearConfigs,
    subscriptions,
    setSubscriptions,
    dues,
    setDues,
    payments,
    setPayments,
    qittat,
    setQittat,
    marriageAids,
    setMarriageAids,
    expenses,
    setExpenses,
    cashTransactions,
    setCashTransactions,
    settings,
    setSettings,
    auditLogs,
    setAuditLogs,
    usersList,
    setUsersList,
    notify,
    user,
    refreshUser,
  });

  const handleNavigate = (page: PageId) => {
    if (!hasPermission(page)) {
      notify('ليس لديك صلاحية للوصول إلى هذا القسم.', 'warning');
      return;
    }
    setActivePage(page);
    if (page !== 'members') {
      setSelectedMemberId(null);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectMemberFromAnywhere = (memberId: string) => {
    if (!hasPermission('members')) return;
    setSelectedMemberId(memberId);
    setActivePage('members');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLogout = () => {
    logout();
    setMobileMenuOpen(false);
    setSelectedMemberId(null);
    navigate('/login', { replace: true });
  };

  // Run connectivity check on mount
  useEffect(() => {
    const runConnectivityCheck = async () => {
      try {
        // 1. Check internet connectivity - use simple no-cors approach
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 5000);
        await fetch('https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js', {
          method: 'HEAD',
          cache: 'no-cache',
          signal: controller.signal,
          mode: 'no-cors'
        });
        clearTimeout(timeoutId);

        // 2. Check Firestore connectivity
        const { db } = await import('./config/firebase');
        const { doc, getDoc } = await import('firebase/firestore');
        const testDoc = doc(db, 'fund_settings', 'default');
        await getDoc(testDoc);

        // 3. Auth state is checked by AuthContext via onAuthStateChanged
        // Wait a bit for auth to initialize
        await new Promise(resolve => setTimeout(resolve, 500));

        setConnectivityChecked(true);
      } catch {
        // If any check fails, still allow the app to proceed
        // The LoadingScreen will show retry option
        setConnectivityChecked(true);
      }
    };

    runConnectivityCheck();
  }, []);

  // Show LoadingScreen while connectivity check is running
  if (!connectivityChecked) {
    return <LoadingScreen />;
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F7FA]">
        <div className="flex flex-col items-center gap-4">
          <div className="w-8 h-8 border-4 border-[#2878C8] border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-[#748399]">جاري التحقق من الجلسة...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  const scopedOverdueCount =
    user.role === 'رئيس المجموعة' && user.groupId
      ? members.filter(
          (m) =>
            m.groupId === user.groupId &&
            m.memberStatus === 'نشط' &&
            m.subscriptionStatus !== 'مسدد'
        ).length
      : members.filter((m) => m.memberStatus === 'نشط' && m.subscriptionStatus !== 'مسدد').length;

  const selectedMemberName =
    activePage === 'members' && selectedMemberId
      ? members.find((m) => m.id === selectedMemberId)?.name
      : undefined;

  return (
    <div className="min-h-screen bg-[#F5F7FA] text-[#172B45]">
      <Sidebar
        activePage={activePage}
        allowedPages={user.permissions}
        onNavigate={handleNavigate}
        onLogout={handleLogout}
        userName={user.name}
        userRole={user.role}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        overdueCount={scopedOverdueCount}
      />

      <div className="lg:pr-64 min-h-screen flex flex-col">
        <Topbar
          activePage={activePage}
          subBreadcrumb={selectedMemberName}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onNavigate={handleNavigate}
          onSelectMember={handleSelectMemberFromAnywhere}
          onLogout={handleLogout}
          members={members}
          payments={payments}
          marriageAids={marriageAids}
          currentUser={user}
        />

        <main className="flex-1 p-3.5 sm:p-6 pb-20 lg:pb-8 max-w-[1440px] w-full mx-auto">
          {activePage === 'dashboard' && (
            <DashboardPage
              members={members}
              groups={groups}
              yearConfigs={yearConfigs}
              subscriptions={subscriptions}
              payments={payments}
              expenses={expenses}
              currentUser={user}
              onNavigate={handleNavigate}
              onSelectMember={handleSelectMemberFromAnywhere}
            />
          )}

          {activePage === 'members' && (
            <MembersPage
              members={members}
              groups={groups}
              subscriptions={subscriptions}
              yearConfigs={yearConfigs}
              payments={payments}
              qittat={qittat}
              marriageAids={marriageAids}
              currentUser={user}
              selectedMemberId={selectedMemberId}
              onSelectMember={setSelectedMemberId}
              onAddMember={handlers.handleAddMember}
              onUpdateMember={handlers.handleUpdateMember}
              onToggleArchiveMember={handlers.handleToggleArchiveMember}
            />
          )}

          {activePage === 'groups' && (
            <GroupsPage
              groups={groups}
              members={members}
              users={usersList}
              subscriptions={subscriptions}
              yearConfigs={yearConfigs}
              currentUser={user}
              onCreateGroup={handlers.handleCreateGroup}
              onUpdateGroup={handlers.handleUpdateGroup}
              onChangeGroupLeader={handlers.handleChangeGroupLeader}
              onAssignMemberToGroup={handlers.handleAssignMemberToGroup}
              onRemoveMemberFromGroup={handlers.handleRemoveMemberFromGroup}
              onBatchMoveMembers={handlers.handleBatchMoveMembers}
              onArchiveGroup={handlers.handleArchiveGroup}
              onRestoreGroup={handlers.handleRestoreGroup}
              onDeleteGroup={handlers.handleDeleteGroup}
              onSelectMember={handleSelectMemberFromAnywhere}
            />
          )}

          {activePage === 'subscriptions' && (
            <SubscriptionsPage
              members={members}
              yearConfigs={yearConfigs}
              subscriptions={subscriptions}
              dues={dues}
              currentUser={user}
              onAddYearConfig={handlers.handleAddYearConfig}
              onUpdateYearConfig={handlers.handleUpdateYearConfig}
              onToggleMonthStatus={handlers.handleToggleMonthStatus}
              onUpdateSubscriptionDetails={handlers.handleUpdateSubscriptionDetails}
              onCreateDuesForYear={handlers.handleCreateDuesForYear}
              onRefreshDues={handlers.handleRefreshDues}
              onSelectMember={handleSelectMemberFromAnywhere}
            />
          )}

          {activePage === 'payments' && (
            <PaymentsPage
              payments={payments}
              members={members}
              groups={groups}
              yearConfigs={yearConfigs}
              subscriptions={subscriptions}
              dues={dues}
              currentUser={user}
              onAddPayment={handlers.handleRecordPaymentAtomic}
              onUpdatePayment={handlers.handleUpdatePayment}
              onRefreshPayments={handlers.handleRefreshPayments}
              onSelectMember={handleSelectMemberFromAnywhere}
            />
          )}

          {activePage === 'overdue' && (
            <OverduePage
              members={members}
              groups={groups}
              dues={dues}
              yearConfigs={yearConfigs}
              currentUser={user}
              onSelectMember={handleSelectMemberFromAnywhere}
              onNavigate={handleNavigate}
            />
          )}

          {activePage === 'qittat' && (
            <QittatPage
              qittat={qittat}
              members={members}
              memberDirectory={memberDirectory}
              users={usersList}
              currentUser={user}
              onCreateQitta={handlers.handleCreateQitta}
              onRecordParticipantPayment={handlers.handleRecordParticipantPayment}
            />
          )}

          {activePage === 'marriage-aid' && (
            <MarriageAidPage
              marriageAids={marriageAids}
              members={members}
              onAddMarriageAid={handlers.handleAddMarriageAid}
              onDisburseAid={handlers.handleDisburseAid}
              onSelectMember={handleSelectMemberFromAnywhere}
            />
          )}

          {activePage === 'expenses' && (
            <ExpensesPage
              expenses={expenses}
              payments={payments}
              cashTransactions={cashTransactions}
              yearConfigs={yearConfigs}
              currentUser={user}
              onAddExpense={handlers.handleAddExpense}
              onUpdateExpense={handlers.handleUpdateExpense}
            />
          )}

          {activePage === 'reports' && (
            <ReportsPage
              members={members}
              groups={groups}
              yearConfigs={yearConfigs}
              subscriptions={subscriptions}
              payments={payments}
              expenses={expenses}
              qittat={qittat}
              marriageAids={marriageAids}
              settings={settings ?? {
                fundName: 'صندوق الإشراف',
                subName: 'ذوي محسن',
                currency: 'ر.س',
                city: 'الرياض',
                notifyOnPayment: true,
                notifyOnOverdue: true,
                notifyOnMarriageAid: true,
                monthlyReminderDay: 25,
                compactTables: false,
              }}
              currentUser={user}
              onNotify={(msg) => notify(msg, 'info')}
            />
          )}

          {activePage === 'users' && (
            <UsersPage
              users={usersList}
              groups={groups}
              onAddUser={handlers.handleAddUser}
              onUpdateUser={handlers.handleUpdateUser}
              onToggleUserStatus={handlers.handleToggleUserStatus}
            />
          )}

          {activePage === 'settings' && (
            <SettingsPage
              settings={settings ?? {
                fundName: 'صندوق الإشراف',
                subName: 'ذوي محسن',
                currency: 'ر.س',
                city: 'الرياض',
                notifyOnPayment: true,
                notifyOnOverdue: true,
                notifyOnMarriageAid: true,
                monthlyReminderDay: 25,
                compactTables: false,
              }}
              yearConfigs={yearConfigs}
              groups={groups}
              users={usersList}
              currentUser={user}
              onSaveSettings={(next) => {
                setSettings(next);
                notify('تم حفظ إعدادات الصندوق بنجاح.');
              }}
              onUpdateYearConfig={handlers.handleUpdateYearConfig}
              onNavigate={handleNavigate}
              onNotify={(msg, type = 'info') => notify(msg, type)}
            />
          )}

          {activePage === 'audit-logs' && (
            <AuditLogsPage
              auditLogs={auditLogs}
              currentUser={user}
              onNavigate={handleNavigate}
            />
          )}

          {activePage === 'cash-transactions' && (
            <CashTransactionsPage
              currentUser={user}
              onNavigate={handleNavigate}
            />
          )}
        </main>
      </div>

      <MobileBottomNav
        activePage={activePage}
        allowedPages={user.permissions}
        onNavigate={handleNavigate}
        onOpenMenu={() => setMobileMenuOpen(true)}
      />

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
      <OfflineBanner />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}