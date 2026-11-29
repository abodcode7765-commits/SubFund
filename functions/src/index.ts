import * as functions from "firebase-functions";
import * as admin from "firebase-admin";

if (!admin.apps.length) {
  admin.initializeApp();
}

import {
  createSystemUser,
  updateSystemUser,
  disableSystemUser,
  bootstrapFirstAdmin,
  syncCustomClaims,
} from "./userManagement";

import {
  initializeMemberDirectory,
  syncMemberDirectory,
} from "./memberDirectory";

import {
  login,
  logout,
  validateSession,
  refreshSession,
  changePassword,
  createCustomToken,
  migratePasswordsToPBKDF2,
} from "./auth";

import {
  healthCheck,
  detailedHealthCheck,
} from "./health";

import {
  listMembers,
  createMember,
  updateMember,
  toggleArchiveMember,
  listGroups,
  createGroup,
  updateGroup,
  changeGroupLeader,
  archiveGroup,
  restoreGroup,
  deleteGroup,
  assignMemberToGroup,
  removeMemberFromGroup,
  batchMoveMembers,
  listYearConfigs,
  createYearConfig,
  updateYearConfig,
  listPayments,
  recordPaymentAtomic,
  listExpenses,
  createExpenseWithCashTransaction,
  listQittat,
  createQitta,
  recordQittaPayment,
  listMarriageAids,
  createMarriageAidWithCashTransaction,
  disburseMarriageAidWithCashTransaction,
  createDuesForYear,
  listDues,
  getReportData,
  listUsers,
} from "./dataOperations";

export {
  createSystemUser,
  updateSystemUser,
  disableSystemUser,
  bootstrapFirstAdmin,
  syncCustomClaims,
  login,
  logout,
  validateSession,
  refreshSession,
  changePassword,
  createCustomToken,
  migratePasswordsToPBKDF2,
  healthCheck,
  detailedHealthCheck,
  initializeMemberDirectory,
  syncMemberDirectory,
  listMembers,
  createMember,
  updateMember,
  toggleArchiveMember,
  listGroups,
  createGroup,
  updateGroup,
  changeGroupLeader,
  archiveGroup,
  restoreGroup,
  deleteGroup,
  assignMemberToGroup,
  removeMemberFromGroup,
  batchMoveMembers,
  listYearConfigs,
  createYearConfig,
  updateYearConfig,
  listPayments,
  recordPaymentAtomic,
  listExpenses,
  createExpenseWithCashTransaction,
  listQittat,
  createQitta,
  recordQittaPayment,
  listMarriageAids,
  createMarriageAidWithCashTransaction,
  disburseMarriageAidWithCashTransaction,
  createDuesForYear,
  listDues,
  getReportData,
  listUsers,
};