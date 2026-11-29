"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.listUsers = exports.getReportData = exports.listDues = exports.createDuesForYear = exports.disburseMarriageAidWithCashTransaction = exports.createMarriageAidWithCashTransaction = exports.listMarriageAids = exports.recordQittaPayment = exports.createQitta = exports.listQittat = exports.createExpenseWithCashTransaction = exports.listExpenses = exports.recordPaymentAtomic = exports.listPayments = exports.updateYearConfig = exports.createYearConfig = exports.listYearConfigs = exports.batchMoveMembers = exports.removeMemberFromGroup = exports.assignMemberToGroup = exports.deleteGroup = exports.restoreGroup = exports.archiveGroup = exports.changeGroupLeader = exports.updateGroup = exports.createGroup = exports.listGroups = exports.toggleArchiveMember = exports.updateMember = exports.createMember = exports.listMembers = exports.syncMemberDirectory = exports.initializeMemberDirectory = exports.detailedHealthCheck = exports.healthCheck = exports.migratePasswordsToPBKDF2 = exports.createCustomToken = exports.changePassword = exports.refreshSession = exports.validateSession = exports.logout = exports.login = exports.syncCustomClaims = exports.bootstrapFirstAdmin = exports.disableSystemUser = exports.updateSystemUser = exports.createSystemUser = void 0;
const admin = __importStar(require("firebase-admin"));
if (!admin.apps.length) {
    admin.initializeApp();
}
const userManagement_1 = require("./userManagement");
Object.defineProperty(exports, "createSystemUser", { enumerable: true, get: function () { return userManagement_1.createSystemUser; } });
Object.defineProperty(exports, "updateSystemUser", { enumerable: true, get: function () { return userManagement_1.updateSystemUser; } });
Object.defineProperty(exports, "disableSystemUser", { enumerable: true, get: function () { return userManagement_1.disableSystemUser; } });
Object.defineProperty(exports, "bootstrapFirstAdmin", { enumerable: true, get: function () { return userManagement_1.bootstrapFirstAdmin; } });
Object.defineProperty(exports, "syncCustomClaims", { enumerable: true, get: function () { return userManagement_1.syncCustomClaims; } });
const memberDirectory_1 = require("./memberDirectory");
Object.defineProperty(exports, "initializeMemberDirectory", { enumerable: true, get: function () { return memberDirectory_1.initializeMemberDirectory; } });
Object.defineProperty(exports, "syncMemberDirectory", { enumerable: true, get: function () { return memberDirectory_1.syncMemberDirectory; } });
const auth_1 = require("./auth");
Object.defineProperty(exports, "login", { enumerable: true, get: function () { return auth_1.login; } });
Object.defineProperty(exports, "logout", { enumerable: true, get: function () { return auth_1.logout; } });
Object.defineProperty(exports, "validateSession", { enumerable: true, get: function () { return auth_1.validateSession; } });
Object.defineProperty(exports, "refreshSession", { enumerable: true, get: function () { return auth_1.refreshSession; } });
Object.defineProperty(exports, "changePassword", { enumerable: true, get: function () { return auth_1.changePassword; } });
Object.defineProperty(exports, "createCustomToken", { enumerable: true, get: function () { return auth_1.createCustomToken; } });
Object.defineProperty(exports, "migratePasswordsToPBKDF2", { enumerable: true, get: function () { return auth_1.migratePasswordsToPBKDF2; } });
const health_1 = require("./health");
Object.defineProperty(exports, "healthCheck", { enumerable: true, get: function () { return health_1.healthCheck; } });
Object.defineProperty(exports, "detailedHealthCheck", { enumerable: true, get: function () { return health_1.detailedHealthCheck; } });
const dataOperations_1 = require("./dataOperations");
Object.defineProperty(exports, "listMembers", { enumerable: true, get: function () { return dataOperations_1.listMembers; } });
Object.defineProperty(exports, "createMember", { enumerable: true, get: function () { return dataOperations_1.createMember; } });
Object.defineProperty(exports, "updateMember", { enumerable: true, get: function () { return dataOperations_1.updateMember; } });
Object.defineProperty(exports, "toggleArchiveMember", { enumerable: true, get: function () { return dataOperations_1.toggleArchiveMember; } });
Object.defineProperty(exports, "listGroups", { enumerable: true, get: function () { return dataOperations_1.listGroups; } });
Object.defineProperty(exports, "createGroup", { enumerable: true, get: function () { return dataOperations_1.createGroup; } });
Object.defineProperty(exports, "updateGroup", { enumerable: true, get: function () { return dataOperations_1.updateGroup; } });
Object.defineProperty(exports, "changeGroupLeader", { enumerable: true, get: function () { return dataOperations_1.changeGroupLeader; } });
Object.defineProperty(exports, "archiveGroup", { enumerable: true, get: function () { return dataOperations_1.archiveGroup; } });
Object.defineProperty(exports, "restoreGroup", { enumerable: true, get: function () { return dataOperations_1.restoreGroup; } });
Object.defineProperty(exports, "deleteGroup", { enumerable: true, get: function () { return dataOperations_1.deleteGroup; } });
Object.defineProperty(exports, "assignMemberToGroup", { enumerable: true, get: function () { return dataOperations_1.assignMemberToGroup; } });
Object.defineProperty(exports, "removeMemberFromGroup", { enumerable: true, get: function () { return dataOperations_1.removeMemberFromGroup; } });
Object.defineProperty(exports, "batchMoveMembers", { enumerable: true, get: function () { return dataOperations_1.batchMoveMembers; } });
Object.defineProperty(exports, "listYearConfigs", { enumerable: true, get: function () { return dataOperations_1.listYearConfigs; } });
Object.defineProperty(exports, "createYearConfig", { enumerable: true, get: function () { return dataOperations_1.createYearConfig; } });
Object.defineProperty(exports, "updateYearConfig", { enumerable: true, get: function () { return dataOperations_1.updateYearConfig; } });
Object.defineProperty(exports, "listPayments", { enumerable: true, get: function () { return dataOperations_1.listPayments; } });
Object.defineProperty(exports, "recordPaymentAtomic", { enumerable: true, get: function () { return dataOperations_1.recordPaymentAtomic; } });
Object.defineProperty(exports, "listExpenses", { enumerable: true, get: function () { return dataOperations_1.listExpenses; } });
Object.defineProperty(exports, "createExpenseWithCashTransaction", { enumerable: true, get: function () { return dataOperations_1.createExpenseWithCashTransaction; } });
Object.defineProperty(exports, "listQittat", { enumerable: true, get: function () { return dataOperations_1.listQittat; } });
Object.defineProperty(exports, "createQitta", { enumerable: true, get: function () { return dataOperations_1.createQitta; } });
Object.defineProperty(exports, "recordQittaPayment", { enumerable: true, get: function () { return dataOperations_1.recordQittaPayment; } });
Object.defineProperty(exports, "listMarriageAids", { enumerable: true, get: function () { return dataOperations_1.listMarriageAids; } });
Object.defineProperty(exports, "createMarriageAidWithCashTransaction", { enumerable: true, get: function () { return dataOperations_1.createMarriageAidWithCashTransaction; } });
Object.defineProperty(exports, "disburseMarriageAidWithCashTransaction", { enumerable: true, get: function () { return dataOperations_1.disburseMarriageAidWithCashTransaction; } });
Object.defineProperty(exports, "createDuesForYear", { enumerable: true, get: function () { return dataOperations_1.createDuesForYear; } });
Object.defineProperty(exports, "listDues", { enumerable: true, get: function () { return dataOperations_1.listDues; } });
Object.defineProperty(exports, "getReportData", { enumerable: true, get: function () { return dataOperations_1.getReportData; } });
Object.defineProperty(exports, "listUsers", { enumerable: true, get: function () { return dataOperations_1.listUsers; } });
//# sourceMappingURL=index.js.map