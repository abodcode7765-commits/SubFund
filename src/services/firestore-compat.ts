import {
  Member,
  Group,
  YearConfig,
  MemberYearSubscription,
  PaymentRecord,
  Qitta,
  MarriageAid,
  Expense,
  FundSettings,
  SystemUser,
  PageId,
  CashTransaction,
  CashTransactionCategory,
  CashTransactionDirection,
  Due,
  DueType,
  AuditLog,
  MemberDirectoryEntry,
  Notification,
} from '../types';
import { toHalalas, fromHalalas } from '../utils/formatters';

import { firestoreService } from './firestore';

// ============================================================
// firestoreService object - matches the old interface
// ============================================================
export const firestoreService = {
  // Members
  listMembers: (params?: { groupId?: string }) => firestoreService.listMembers(params),
  createMember: (data: any) => firestoreService.createMember(data),
  updateMember: (id: string, data: any) => firestoreService.updateMember(id, data),
  toggleArchiveMember: (id: string) => firestoreService.toggleArchiveMember(id),
  importOfficialMembers: (members: any[]) => firestoreService.importOfficialMembers(members),
  createOrUpdateMemberDirectory: (entry: any) => firestoreService.createOrUpdateMemberDirectory(entry),
  
  // Groups
  listGroups: () => firestoreService.listGroups(),
  createGroup: (data: any) => firestoreService.createGroup(data),
  updateGroup: (id: string, data: any) => firestoreService.updateGroup(id, data),
  changeGroupLeader: (groupId: string, newLeaderId: string, newLeaderUserId?: string) => firestoreService.changeGroupLeader(groupId, newLeaderId, newLeaderUserId),
  
  // Year Configs
  listYearConfigs: () => firestoreService.listYearConfigs(),
  getYearConfig: (year: number) => firestoreService.getYearConfig(year),
  createYearConfig: (cfg: any) => firestoreService.createYearConfig(cfg.year, cfg.foundingFee, cfg.monthlyFee, cfg.monthsCount),
  updateYearConfig: (cfg: any) => firestoreService.updateYearConfig(cfg.year, cfg.foundingFee, cfg.monthlyFee, cfg.monthsCount),
  
  // Subscriptions (legacy)
  listSubscriptions: () => firestoreService.listSubscriptions(),
  createOrUpdateSubscription: (data: any) => firestoreService.createOrUpdateSubscription(data),
  updateSubscriptionStatus: (memberId: string, year: number, updates: any) => firestoreService.updateSubscriptionStatus(memberId, year, updates),
  
  // Dues
  createDuesForYear: (year: number, yearConfig: any, members: any[]) => firestoreService.createDuesForYear(year, yearConfig, members),
  listDues: (params?: any) => firestoreService.listDues(params),
  
  // Payments
  listPayments: () => firestoreService.listPayments(),
  listPaymentsForMemberYear: (memberId: string, year: number) => firestoreService.listPaymentsForMemberYear(memberId, year),
  recordPaymentAtomic: (data: any) => firestoreService.recordPaymentAtomic(data),
  
  // Qittat
  listQittat: () => firestoreService.listQittat(),
  createQitta: (qitta: any) => firestoreService.createQitta(qitta),
  updateQitta: (qitta: any) => firestoreService.updateQitta(qitta),
  recordQittaPayment: (qittaId: string, memberId: string, amountPaidNow: number) => firestoreService.recordQittaPayment(qittaId, memberId, amountPaidNow),
  
  // Marriage Aids
  listMarriageAids: () => firestoreService.listMarriageAids(),
  createMarriageAidWithCashTransaction: (aid: any, cashTxData: any) => firestoreService.createMarriageAidWithCashTransaction({ aidData: aid, cashTxData }),
  disburseMarriageAidWithCashTransaction: (aidId: string, disbursementDate: string, cashTxData: any) => firestoreService.disburseMarriageAidWithCashTransaction({ aidId, disbursementDate, cashTxData }),
  
  // Expenses
  listExpenses: () => firestoreService.listExpenses(),
  createExpenseWithCashTransaction: (data: any) => firestoreService.createExpenseWithCashTransaction(data),
  recalculateExpensesRunningBalance: (year: number) => firestoreService.recalculateExpensesRunningBalance(year),
  recalculateAllExpensesRunningBalances: () => firestoreService.recalculateAllExpensesRunningBalances(),
  
  // Cash Transactions
  listCashTransactions: (params?: any) => firestoreService.listCashTransactions(params),
  checkCashTransactionIdempotency: (idempotencyKey: string) => firestoreService.checkCashTransactionIdempotency(idempotencyKey),
  createCashTransaction: (data: any) => firestoreService.createCashTransaction(data),
  createCashTransactionAtomic: (data: any) => firestoreService.createCashTransactionAtomic(data),
  getFundBalance: () => firestoreService.getFundBalance(),
  
  // Users
  listUsers: () => firestoreService.listUsers(),
  createUser: (data: any) => firestoreService.createUser(data),
  updateUser: (id: string, data: any) => firestoreService.updateUser(id, data),
  disableUser: (id: string) => firestoreService.disableUser(id),
  
  // Overdue
  getOverdueDues: (params?: any) => firestoreService.getOverdueDues(params),
  
  // Fund Settings
  getSettings: () => firestoreService.getSettings(),
  getFundSettings: () => firestoreService.getFundSettings(),
  updateFundSettings: (settings: any) => firestoreService.updateFundSettings(settings),
  listMemberDirectory: () => firestoreService.listMemberDirectory(),
  
  // Reports
  getReportData: (data: any) => firestoreService.getReportData(data),
  
  // Financial Engine
  getAllSubscriptionsForYear: (year: number) => firestoreService.getAllSubscriptionsForYear(year),
};