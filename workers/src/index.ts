import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { initializeFirebaseAdmin, getAdminAuth, getAdminDb } from './firebase-admin';
import { verifyIdToken, requireFundManager, DecodedToken } from './auth';
import { createUser, updateUser, disableUser, listUsers } from './users';
import { 
  listGroups, 
  createGroup, 
  updateGroup, 
  archiveGroup, 
  restoreGroup, 
  deleteGroup, 
  changeGroupLeader,
  assignMemberToGroup,
  removeMemberFromGroup,
  batchMoveMembers
} from './groups';
import { 
  listYearConfigs, 
  getYearConfig, 
  createYearConfig, 
  updateYearConfig, 
  deleteYearConfig 
} from './year-configs';
import { 
  listDues, 
  getDuesByMemberYear, 
  createDuesForYear, 
  updateDuesStatus, 
  refreshDues 
} from './dues';
import { 
  recordPaymentAtomic, 
  listPayments, 
  getPaymentDetails 
} from './payments';
import { 
  getOverdueDues, 
  getOverdueSummary, 
  getMemberOverdueDetails 
} from './overdue';
import { 
  listQittat, 
  getQittaDetails, 
  createQitta, 
  recordQittaPayment, 
  updateQitta 
} from './qittat';
import { 
  listMarriageAids, 
  createMarriageAid, 
  disburseMarriageAid, 
  updateMarriageAid,
  getMarriageAidStats 
} from './marriage-aid';
import { 
  listCashTransactions, 
  getCashTransactionsByYear, 
  getCashTransactionsByMember, 
  getCashTransactionsByGroup, 
  createCashTransactionAtomic, 
  checkCashTransactionIdempotency,
  getCashTransactionDetails,
  getFundBalance
} from './cash-transactions';
import { 
  listExpenses, 
  getExpenseDetails, 
  createExpense, 
  updateExpense, 
  deleteExpense,
  getBalance 
} from './expenses';
import { 
  getDashboardStats, 
  getFinancialReport, 
  getMemberFinancialReport 
} from './reports';
import { 
  importMembers, 
  createMember 
} from './members';

type Env = {
  FIREBASE_SERVICE_ACCOUNT: string;
  FIREBASE_PROJECT_ID: string;
};

const app = new Hono<{ Bindings: Env }>();

app.use('*', cors({
  origin: ['http://localhost:3000', 'https://*.netlify.app', 'https://*.web.app', 'https://*.firebaseapp.com'],
  allowHeaders: ['Content-Type', 'Authorization'],
  allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
}));

// Initialize Firebase Admin on first request
app.use('*', async (c, next) => {
  if (!getAdminAuth().app) {
    initializeFirebaseAdmin(c.env.FIREBASE_SERVICE_ACCOUNT);
  }
  await next();
});

// Auth middleware
async function authMiddleware(c: any, next: any) {
  const authHeader = c.req.header('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return c.json({ error: 'Unauthorized' }, 401);
  }
  const idToken = authHeader.substring(7);
  try {
    const decoded = await verifyIdToken(idToken);
    c.set('user', decoded);
    await next();
  } catch {
    return c.json({ error: 'Invalid token' }, 401);
  }
}

// Health check
app.get('/api/health', (c) => c.json({ status: 'ok' }));

// ============================================================
// USERS API
// ============================================================
app.get('/api/users', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  await requireFundManager(decoded);
  const users = await listUsers();
  return c.json({ users });
});

app.post('/api/users', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const body = await c.req.json();
  const result = await createUser(decoded, body);
  return c.json(result);
});

app.put('/api/users/:id', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const userId = c.req.param('id');
  const body = await c.req.json();
  const result = await updateUser(decoded, userId, body);
  return c.json(result);
});

app.delete('/api/users/:id', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const userId = c.req.param('id');
  const result = await disableUser(decoded, userId);
  return c.json(result);
});

// ============================================================
// GROUPS API
// ============================================================
app.get('/api/groups', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const groups = await listGroups(decoded);
  return c.json({ groups });
});

app.post('/api/groups', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const body = await c.req.json();
  const result = await createGroup(decoded, body);
  return c.json(result);
});

app.put('/api/groups/:id', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const groupId = c.req.param('id');
  const body = await c.req.json();
  const result = await updateGroup(decoded, groupId, body);
  return c.json(result);
});

app.post('/api/groups/archive', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const body = await c.req.json();
  const result = await archiveGroup(decoded, body.groupId);
  return c.json(result);
});

app.post('/api/groups/restore', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const body = await c.req.json();
  const result = await restoreGroup(decoded, body.groupId);
  return c.json(result);
});

app.post('/api/groups/delete', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const body = await c.req.json();
  const result = await deleteGroup(decoded, body.groupId);
  return c.json(result);
});

app.post('/api/groups/change-leader', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const body = await c.req.json();
  const result = await changeGroupLeader(decoded, body.groupId, body.newLeaderId, body.newLeaderUserId);
  return c.json(result);
});

app.post('/api/groups/assign-member', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const body = await c.req.json();
  const result = await assignMemberToGroup(decoded, body.memberId, body.groupId);
  return c.json(result);
});

app.post('/api/groups/remove-member', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const body = await c.req.json();
  const result = await removeMemberFromGroup(decoded, body.memberId);
  return c.json(result);
});

app.post('/api/groups/batch-move', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const body = await c.req.json();
  const result = await batchMoveMembers(decoded, body.memberIds, body.targetGroupId);
  return c.json(result);
});

// ============================================================
// YEAR CONFIGS API
// ============================================================
app.get('/api/year-configs', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const configs = await listYearConfigs(decoded);
  return c.json({ yearConfigs: configs });
});

app.get('/api/year-configs/:year', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const year = parseInt(c.req.param('year'));
  const config = await getYearConfig(decoded, year);
  return c.json({ yearConfig: config });
});

app.post('/api/year-configs', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const body = await c.req.json();
  const result = await createYearConfig(decoded, body);
  return c.json(result);
});

app.put('/api/year-configs/:year', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const year = parseInt(c.req.param('year'));
  const body = await c.req.json();
  const result = await updateYearConfig(decoded, year, body);
  return c.json(result);
});

app.delete('/api/year-configs/:year', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const year = parseInt(c.req.param('year'));
  const result = await deleteYearConfig(decoded, year);
  return c.json(result);
});

// ============================================================
// DUES API
// ============================================================
app.get('/api/dues', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const year = c.req.query('year') ? parseInt(c.req.query('year')!) : undefined;
  const groupId = c.req.query('groupId') || undefined;
  const memberId = c.req.query('memberId') || undefined;
  const type = c.req.query('type') || undefined;
  const status = c.req.query('status') || undefined;
  const dues = await listDues(decoded, { year, groupId, memberId, type, status });
  return c.json({ dues });
});

app.get('/api/dues/member/:memberId/year/:year', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const memberId = c.req.param('memberId');
  const year = parseInt(c.req.param('year'));
  const dues = await getDuesByMemberYear(decoded, memberId, year);
  return c.json({ dues });
});

app.post('/api/dues/create/:year', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const year = parseInt(c.req.param('year'));
  const result = await createDuesForYear(decoded, year);
  return c.json(result);
});

app.put('/api/dues/:id', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const id = c.req.param('id');
  const body = await c.req.json();
  const result = await updateDuesStatus(decoded, id, body);
  return c.json(result);
});

app.post('/api/dues/refresh/:year', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const year = parseInt(c.req.param('year'));
  const result = await refreshDues(decoded, year);
  return c.json(result);
});

// ============================================================
// PAYMENTS API
// ============================================================
app.post('/api/payments', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const body = await c.req.json();
  const result = await recordPaymentAtomic(decoded, body);
  return c.json(result);
});

app.get('/api/payments', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const memberId = c.req.query('memberId') || undefined;
  const year = c.req.query('year') ? parseInt(c.req.query('year')!) : undefined;
  const groupId = c.req.query('groupId') || undefined;
  const dateFrom = c.req.query('dateFrom') || undefined;
  const dateTo = c.req.query('dateTo') || undefined;
  const limit = c.req.query('limit') ? parseInt(c.req.query('limit')!) : undefined;
  const payments = await listPayments(decoded, { memberId, year, groupId, dateFrom, dateTo, limit });
  return c.json({ payments });
});

app.get('/api/payments/:id', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const id = c.req.param('id');
  const payment = await getPaymentDetails(decoded, id);
  return c.json({ payment });
});

// ============================================================
// OVERDUE API
// ============================================================
app.get('/api/overdue', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const year = c.req.query('year') ? parseInt(c.req.query('year')!) : undefined;
  const groupId = c.req.query('groupId') || undefined;
  const memberId = c.req.query('memberId') || undefined;
  const type = c.req.query('type') || undefined;
  const status = c.req.query('status') || undefined;
  const overdue = await getOverdueDues(decoded, { year, groupId, memberId, type, status });
  return c.json({ overdue });
});

app.get('/api/overdue/summary', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const year = c.req.query('year') ? parseInt(c.req.query('year')!) : undefined;
  const summary = await getOverdueSummary(decoded, year);
  return c.json({ summary });
});

app.get('/api/overdue/member/:memberId', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const memberId = c.req.param('memberId');
  const year = c.req.query('year') ? parseInt(c.req.query('year')!) : undefined;
  const details = await getMemberOverdueDetails(decoded, memberId, year);
  return c.json({ details });
});

// ============================================================
// QITTAT API
// ============================================================
app.get('/api/qittat', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const status = c.req.query('status') || undefined;
  const limit = c.req.query('limit') ? parseInt(c.req.query('limit')!) : undefined;
  const qittat = await listQittat(decoded, { status, limit });
  return c.json({ qittat });
});

app.get('/api/qittat/:id', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const id = c.req.param('id');
  const qitta = await getQittaDetails(decoded, id);
  return c.json({ qitta });
});

app.post('/api/qittat', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const body = await c.req.json();
  const result = await createQitta(decoded, body);
  return c.json(result);
});

app.post('/api/qittat/payment', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const body = await c.req.json();
  const result = await recordQittaPayment(decoded, body);
  return c.json(result);
});

app.put('/api/qittat/:id', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const id = c.req.param('id');
  const body = await c.req.json();
  const result = await updateQitta(decoded, id, body);
  return c.json(result);
});

// ============================================================
// MARRIAGE AID API
// ============================================================
app.get('/api/marriage-aids', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const status = c.req.query('status') || undefined;
  const year = c.req.query('year') ? parseInt(c.req.query('year')!) : undefined;
  const limit = c.req.query('limit') ? parseInt(c.req.query('limit')!) : undefined;
  const aids = await listMarriageAids(decoded, { status, year, limit });
  return c.json({ aids });
});

app.post('/api/marriage-aids', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const body = await c.req.json();
  const result = await createMarriageAid(decoded, body);
  return c.json(result);
});

app.post('/api/marriage-aids/:id/disburse', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const id = c.req.param('id');
  const body = await c.req.json();
  const result = await disburseMarriageAid(decoded, id, body.disbursementDate);
  return c.json(result);
});

app.put('/api/marriage-aids/:id', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const id = c.req.param('id');
  const body = await c.req.json();
  const result = await updateMarriageAid(decoded, id, body);
  return c.json(result);
});

app.get('/api/marriage-aids/stats', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const stats = await getMarriageAidStats(decoded);
  return c.json({ stats });
});

// ============================================================
// CASH TRANSACTIONS API (Unified Cash Ledger)
// ============================================================
app.get('/api/cash-transactions', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const year = c.req.query('year') ? parseInt(c.req.query('year')!) : undefined;
  const memberId = c.req.query('memberId') || undefined;
  const groupId = c.req.query('groupId') || undefined;
  const category = c.req.query('category') || undefined;
  const direction = c.req.query('direction') || undefined;
  const dateFrom = c.req.query('dateFrom') || undefined;
  const dateTo = c.req.query('dateTo') || undefined;
  const limit = c.req.query('limit') ? parseInt(c.req.query('limit')!) : undefined;
  const transactions = await listCashTransactions(decoded, { year, memberId, groupId, category, direction, dateFrom, dateTo, limit });
  return c.json({ transactions });
});

app.get('/api/cash-transactions/by-year/:year', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const year = parseInt(c.req.param('year'));
  const transactions = await getCashTransactionsByYear(decoded, year);
  return c.json({ transactions });
});

app.get('/api/cash-transactions/by-member/:memberId', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const memberId = c.req.param('memberId');
  const transactions = await getCashTransactionsByMember(decoded, memberId);
  return c.json({ transactions });
});

app.get('/api/cash-transactions/by-group/:groupId', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const groupId = c.req.param('groupId');
  const transactions = await getCashTransactionsByGroup(decoded, groupId);
  return c.json({ transactions });
});

app.get('/api/cash-transactions/:id', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const id = c.req.param('id');
  const transaction = await getCashTransactionDetails(decoded, id);
  return c.json({ transaction });
});

app.post('/api/cash-transactions', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const body = await c.req.json();
  const result = await createCashTransactionAtomic(decoded, body);
  return c.json(result);
});

app.post('/api/cash-transactions/check-idempotency', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const body = await c.req.json();
  const existingId = await checkCashTransactionIdempotency(decoded, body.idempotencyKey);
  return c.json({ exists: !!existingId, existingId });
});

app.get('/api/balance', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const balance = await getFundBalance(decoded);
  return c.json({ balance });
});

// ============================================================
// MEMBERS IMPORT API
// ============================================================
app.post('/api/members/import', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const body = await c.req.json();
  const result = await importMembers(decoded, body.members);
  return c.json({ result });
});

app.post('/api/members', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const body = await c.req.json();
  const result = await createMember(decoded, body);
  return c.json(result);
});

// ============================================================
// EXPENSES API
// ============================================================
app.get('/api/expenses', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const year = c.req.query('year') ? parseInt(c.req.query('year')!) : undefined;
  const category = c.req.query('category') || undefined;
  const dateFrom = c.req.query('dateFrom') || undefined;
  const dateTo = c.req.query('dateTo') || undefined;
  const limit = c.req.query('limit') ? parseInt(c.req.query('limit')!) : undefined;
  const expenses = await listExpenses(decoded, { year, category, dateFrom, dateTo, limit });
  return c.json({ expenses });
});

app.get('/api/expenses/:id', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const id = c.req.param('id');
  const expense = await getExpenseDetails(decoded, id);
  return c.json({ expense });
});

app.post('/api/expenses', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const body = await c.req.json();
  const result = await createExpense(decoded, body);
  return c.json(result);
});

app.put('/api/expenses/:id', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const id = c.req.param('id');
  const body = await c.req.json();
  const result = await updateExpense(decoded, id, body);
  return c.json(result);
});

app.delete('/api/expenses/:id', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const id = c.req.param('id');
  const result = await deleteExpense(decoded, id);
  return c.json(result);
});

// ============================================================
// REPORTS API
// ============================================================
app.get('/api/reports/dashboard', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const stats = await getDashboardStats(decoded);
  return c.json({ stats });
});

app.get('/api/reports/financial', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const year = c.req.query('year') ? parseInt(c.req.query('year')!) : undefined;
  const groupId = c.req.query('groupId') || undefined;
  const dateFrom = c.req.query('dateFrom') || undefined;
  const dateTo = c.req.query('dateTo') || undefined;
  const report = await getFinancialReport(decoded, { year, groupId, dateFrom, dateTo });
  return c.json({ report });
});

app.get('/api/reports/member/:memberId', authMiddleware, async (c) => {
  const decoded = c.get('user') as DecodedToken;
  const memberId = c.req.param('memberId');
  const report = await getMemberFinancialReport(decoded, memberId);
  return c.json({ report });
});

export default app;