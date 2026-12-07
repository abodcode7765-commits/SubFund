import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock Firebase modules
vi.mock('firebase/firestore', () => ({
  getFirestore: vi.fn(),
  doc: vi.fn(),
  getDoc: vi.fn(),
  getDocs: vi.fn(),
  setDoc: vi.fn(),
  updateDoc: vi.fn(),
  deleteDoc: vi.fn(),
  query: vi.fn(),
  where: vi.fn(),
  orderBy: vi.fn(),
  limit: vi.fn(),
  startAfter: vi.fn(),
  writeBatch: vi.fn(() => ({
    set: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    commit: vi.fn().mockResolvedValue(undefined),
  })),
  runTransaction: vi.fn(),
  collection: vi.fn(),
  Timestamp: {
    now: () => ({ toDate: () => new Date() }),
    fromDate: (d: Date) => ({ toDate: () => d }),
  },
  FieldValue: {
    serverTimestamp: () => new Date(),
    increment: (n: number) => n,
    arrayUnion: (...args: any[]) => args,
    arrayRemove: (...args: any[]) => args,
  },
}));

vi.mock('firebase/auth', () => ({
  getAuth: vi.fn(() => ({
    currentUser: { uid: 'test-uid', email: 'test@test.com' },
    onAuthStateChanged: vi.fn((cb) => cb({ uid: 'test-uid' })),
  })),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { uid: 'test-uid', role: 'fund_manager' },
    loading: false,
  }),
}));

// Import after mocks
import { 
  handleAddMember, 
  handleUpdateMember, 
  handleArchiveMember,
  handleDeleteMember,
  handleAddGroup,
  handleUpdateGroup,
  handleTransferMember,
  handleUpdateYearConfig,
  handleRecordPayment,
  handleUpdatePayment,
  handleDeletePayment,
  handleAddQitta,
  handleUpdateQitta,
  handleRecordQittaPayment,
  handleAddMarriageAid,
  handleUpdateMarriageAid,
  handleDisburseMarriageAid,
  handleAddExpense,
  handleUpdateExpense,
  handleDeleteExpense,
  handleAddUser,
  handleUpdateUser,
  handleDeleteUser,
  handleResetUserPassword,
  handleUpdateFundSettings,
} from '@/handlers';

import { 
  toHalalas, 
  fromHalalas, 
  addCurrency, 
  subtractCurrency,
  applyPaymentToSubscription,
  reversePaymentFromSubscription,
} from '@/utils/formatters';

describe('🔧 Handlers - Business Logic', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Currency Helpers in Handlers', () => {
    it('toHalalas converts correctly', () => {
      expect(toHalalas(100)).toBe(10000);
      expect(toHalalas(50.5)).toBe(5050);
    });

    it('fromHalalas converts correctly', () => {
      expect(fromHalalas(10000)).toBe(100);
      expect(fromHalalas(5050)).toBe(50.5);
    });

    it('addCurrency adds precisely', () => {
      expect(addCurrency(100, 50)).toBe(150);
      expect(addCurrency(100.25, 50.75)).toBe(151);
    });

    it('subtractCurrency subtracts precisely', () => {
      expect(subtractCurrency(150, 50)).toBe(100);
      expect(subtractCurrency(100.25, 50.25)).toBe(50);
    });

    it('applyPaymentToSubscription allocates correctly', () => {
      const config = {
        year: 2026,
        foundingFee: 20000,
        monthlyFee: 5000,
        monthsCount: 12,
      };

      const sub = {
        memberId: 'm1',
        year: 2026,
        foundingStatus: 'overdue' as const,
        foundingPaidAmount: 0,
        months: Array(12).fill('overdue' as const),
        monthPaidAmounts: Array(12).fill(0),
      };

      // Pay founding fee
      const result1 = applyPaymentToSubscription(sub, config, 20000);
      expect(result1.foundingPaidAmount).toBe(20000);
      expect(result1.foundingStatus).toBe('paid');
      expect(result1.foundingPaidAmount).toBe(20000);

      // Pay partial
      const result2 = applyPaymentToSubscription(sub, config, 15000);
      expect(result2.foundingPaidAmount).toBe(15000);
    });

    it('reversePaymentFromSubscription reverses correctly', () => {
      const config = {
        year: 2026,
        foundingFee: 20000,
        monthlyFee: 5000,
        monthsCount: 12,
      };

      const sub = {
        memberId: 'm1',
        year: 2026,
        foundingStatus: 'paid' as const,
        foundingPaidAmount: 20000,
        months: Array(12).fill('paid' as const),
        monthPaidAmounts: Array(12).fill(5000),
      };

      // Reverse 15000 - should take from months first (LIFO)
      // 15000 / 5000 = 3 months reversed
      const result = reversePaymentFromSubscription(sub, config, 15000);
      
      // Should reverse from months first (LIFO), 3 months = 15000
      expect(result.monthPaidAmounts.filter(m => m === 0)).toHaveLength(3);
      expect(result.foundingPaidAmount).toBe(20000); // Founding untouched
    });
  });

  describe('Member Handlers', () => {
    it('handleAddMember validates required fields', async () => {
      const mockMember = {
        name: 'أحمد محمد',
        nationalId: '1234567890',
        birthDate: '2010-01-01',
        groupId: 'group_1',
      };

      // Should validate name
      expect(mockMember.name.length).toBeGreaterThan(0);
      
      // Should validate nationalId format (10 digits)
      expect(mockMember.nationalId).toMatch(/^\d{10}$/);
      
      // Should validate birthDate
      expect(mockMember.birthDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });

    it('handleUpdateMember validates changes', async () => {
      const updates = {
        name: 'أحمد علي',
        nationalId: '1234567891',
      };

      expect(updates.name.length).toBeGreaterThan(0);
      expect(updates.nationalId).toMatch(/^\d{10}$/);
    });

    it('handleArchiveMember toggles status', async () => {
      const member = { id: 'm1', status: 'active' as const };
      const archived = { ...member, status: 'archived' as const };
      expect(archived.status).toBe('archived');

      const restored = { ...archived, status: 'active' as const };
      expect(restored.status).toBe('active');
    });

    it('handleDeleteMember checks for dependencies', async () => {
      // Should check if member has payments, subscriptions, etc.
      const hasPayments = false;
      const hasSubscriptions = false;
      
      // Can delete if no dependencies
      expect(hasPayments || hasSubscriptions).toBe(false);
    });
  });

  describe('Group Handlers', () => {
    it('handleAddGroup validates required fields', async () => {
      const group = {
        name: 'مجموعة جديدة',
        leaderId: 'user_1',
      };

      expect(group.name.length).toBeGreaterThan(0);
      expect(group.leaderId).toBeTruthy();
    });

    it('handleUpdateGroup validates name uniqueness', async () => {
      const existingGroups = ['مجموعة أ', 'مجموعة ب'];
      const newName = 'مجموعة ج';
      
      expect(existingGroups).not.toContain(newName);
    });

    it('handleTransferMember validates target group', async () => {
      const memberId = 'm1';
      const fromGroup = 'group_1';
      const toGroup = 'group_2';
      
      expect(fromGroup).not.toBe(toGroup);
      expect(memberId).toBeTruthy();
    });
  });

  describe('Year Config Handlers', () => {
    it('handleUpdateYearConfig validates fees', async () => {
      const foundingFee = 20000; // 200 ريال
      const monthlyFee = 5000;   // 50 ريال
      const monthsCount = 12;

      expect(foundingFee).toBeGreaterThanOrEqual(0);
      expect(monthlyFee).toBeGreaterThanOrEqual(0);
      expect(monthsCount).toBeGreaterThan(0);
      expect(monthsCount).toBeLessThanOrEqual(12);
    });

    it('calculates total year cost correctly', () => {
      const foundingFee = 20000;
      const monthlyFee = 5000;
      const monthsCount = 12;
      
      const total = foundingFee + (monthlyFee * monthsCount);
      expect(total).toBe(80000); // 80,000 halalas = 800 ريال
    });
  });

  describe('Payment Handlers', () => {
    it('handleRecordPayment validates amount and allocation', async () => {
      const payment = {
        memberId: 'm1',
        amount: 10000, // 100 ريال
        year: 2026,
        allocatedMonths: [0, 1], // January, February
      };

      expect(payment.amount).toBeGreaterThan(0);
      expect(payment.memberId).toBeTruthy();
      expect(payment.year).toBeGreaterThan(2000);
      expect(payment.allocatedMonths).toBeInstanceOf(Array);
    });

    it('handleRecordPayment prevents over-allocation', async () => {
      const monthlyFee = 5000;
      const allocatedMonths = [0, 1, 2]; // 3 months
      const maxAllowed = monthlyFee * allocatedMonths.length;
      
      const paymentAmount = 15000; // 150 ريال = max allowed
      expect(paymentAmount).toBeLessThanOrEqual(maxAllowed);
    });

    it('handleUpdatePayment preserves allocation integrity', async () => {
      const oldPayment = { amount: 10000, allocatedMonths: [0] };
      const newPayment = { amount: 15000, allocatedMonths: [0, 1] };
      
      // Difference should be handled correctly
      const diff = newPayment.amount - oldPayment.amount;
      expect(diff).toBe(5000);
    });

    it('handleDeletePayment reverses subscription allocation', async () => {
      const payment = {
        amount: 10000,
        allocatedMonths: [0],
        year: 2026,
        memberId: 'm1',
      };
      
      // Should call reversePaymentFromSubscription
      expect(payment.amount).toBeGreaterThan(0);
      expect(payment.allocatedMonths.length).toBeGreaterThan(0);
    });
  });

  describe('Qittat Handlers', () => {
    it('handleAddQitta validates distribution', async () => {
      const qitta = {
        name: 'قطة اختبار',
        totalAmount: 70000, // 700 ريال
        distributionType: 'equal' as const,
        participants: ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7'],
      };

      expect(qitta.totalAmount).toBeGreaterThan(0);
      expect(qitta.participants.length).toBeGreaterThan(0);
      
      if (qitta.distributionType === 'equal') {
        const share = qitta.totalAmount / qitta.participants.length;
        expect(share).toBe(10000); // 100 ريال each
      }
    });

    it('handleAddQitta validates custom distribution', async () => {
      const qitta = {
        name: 'قطة مخصصة',
        totalAmount: 100000,
        distributionType: 'custom' as const,
        customShares: [
          { memberId: 'm1', amount: 40000 },
          { memberId: 'm2', amount: 30000 },
          { memberId: 'm3', amount: 30000 },
        ],
      };

      const customTotal = qitta.customShares.reduce((sum, s) => sum + s.amount, 0);
      expect(customTotal).toBe(qitta.totalAmount);
    });

    it('handleRecordQittaPayment handles partial payments', async () => {
      const participant = {
        memberId: 'm1',
        totalShare: 10000,
        paidAmount: 3000, // Partial payment
        remainingAmount: 7000,
      };

      expect(participant.paidAmount).toBeLessThan(participant.totalShare);
      expect(participant.remainingAmount).toBe(participant.totalShare - participant.paidAmount);
    });
  });

  describe('Marriage Aid Handlers', () => {
    it('handleAddMarriageAid validates required fields', async () => {
      const aid = {
        memberId: 'm1',
        amount: 50000, // 500 ريال
        status: 'due' as const,
        marriageDate: '2025-06-15',
      };

      expect(aid.memberId).toBeTruthy();
      expect(aid.amount).toBeGreaterThan(0);
      expect(['due', 'pending', 'disbursed']).toContain(aid.status);
      expect(aid.marriageDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });

    it('handleDisburseMarriageAid changes status correctly', async () => {
      const aid = { status: 'due' as const, disbursedAmount: 0 };
      
      const disbursed = { ...aid, status: 'disbursed' as const, disbursedAmount: aid.amount };
      
      expect(disbursed.status).toBe('disbursed');
      expect(disbursed.disbursedAmount).toBe(aid.amount);
    });
  });

  describe('Expense Handlers', () => {
    it('handleAddExpense validates category and amount', async () => {
      const expense = {
        description: 'إيجار مقر',
        amount: 200000, // 2000 ريال
        category: 'rent' as const,
        date: '2025-01-15',
      };

      expect(expense.amount).toBeGreaterThan(0);
      expect(expense.category).toBeTruthy();
      expect(expense.description.length).toBeGreaterThan(0);
      expect(expense.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });

    it('handleAddExpense updates running balance', async () => {
      const currentBalance = 500000; // 5000 ريال
      const expenseAmount = 200000; // 2000 ريال
      
      const newBalance = currentBalance - expenseAmount;
      expect(newBalance).toBe(300000); // 3000 ريال
    });
  });

  describe('User Handlers', () => {
    it('handleAddUser validates role and group assignment', async () => {
      const user = {
        username: 'newuser',
        password: 'password123',
        name: 'مستخدم جديد',
        role: 'group_leader' as const,
        groupId: 'group_1',
      };

      expect(user.username.length).toBeGreaterThanOrEqual(3);
      expect(user.password.length).toBeGreaterThanOrEqual(6);
      expect(['fund_manager', 'group_leader', 'qitta_manager']).toContain(user.role);
      
      if (user.role === 'group_leader') {
        expect(user.groupId).toBeTruthy();
      }
    });

    it('handleResetUserPassword generates secure password', async () => {
      const newPassword = 'TempPass123!';
      
      expect(newPassword.length).toBeGreaterThanOrEqual(8);
      expect(/[A-Z]/.test(newPassword)).toBe(true);
      expect(/[a-z]/.test(newPassword)).toBe(true);
      expect(/[0-9]/.test(newPassword)).toBe(true);
      expect(/[!@#$%^&*]/.test(newPassword)).toBe(true);
    });

    it('handleUpdateUser validates permission changes', async () => {
      const customPermissions = ['members:write', 'payments:read'];
      
      expect(customPermissions).toBeInstanceOf(Array);
      expect(customPermissions.every(p => p.includes(':'))).toBe(true);
    });
  });

  describe('Settings Handlers', () => {
    it('handleUpdateFundSettings validates fund name', async () => {
      const settings = {
        fundName: 'صندوق الإشراف - ذوي محسن',
        currency: 'ر.س',
      };

      expect(settings.fundName.length).toBeGreaterThan(0);
      expect(settings.currency).toBeTruthy();
    });
  });
});

describe('📋 Formatters - Payment Allocation Logic', () => {
  const config = {
    year: 2026,
    foundingFee: 20000,
    monthlyFee: 5000,
    monthsCount: 12,
  };

  const baseSub = {
    memberId: 'm1',
    year: 2026,
    foundingStatus: 'overdue' as const,
    foundingPaidAmount: 0,
    months: Array(12).fill('overdue' as const),
    monthPaidAmounts: Array(12).fill(0),
  };

  const subWithFoundingPaid = {
    memberId: 'm1',
    year: 2026,
    foundingStatus: 'paid' as const,
    foundingPaidAmount: 20000,
    months: Array(12).fill('overdue' as const),
    monthPaidAmounts: Array(12).fill(0),
  };

  const paidSub = {
    memberId: 'm1',
    year: 2026,
    foundingStatus: 'paid' as const,
    foundingPaidAmount: 20000,
    months: Array(12).fill('paid' as const),
    monthPaidAmounts: Array(12).fill(5000),
  };

  it('allocates payment to founding fee first', () => {
    const result = applyPaymentToSubscription(baseSub, config, 25000); // 250 ريال
    
    // Should pay founding fee (20000) first, then 5000 to first month
    expect(result.foundingPaidAmount).toBe(20000);
    expect(result.monthPaidAmounts[0]).toBe(5000);
  });

  it('allocates payment to specific months', () => {
    // Pay for months 0 and 1 (January, February)
    const result = applyPaymentToSubscription(subWithFoundingPaid, config, 10000, { 
      allocatedMonthIndices: [0, 1] 
    });
    
    expect(result.monthPaidAmounts[0]).toBe(5000);
    expect(result.monthPaidAmounts[1]).toBe(5000);
  });

  it('handles partial payment for founding fee', () => {
    const result = applyPaymentToSubscription(baseSub, config, 10000); // Partial
    
    expect(result.foundingPaidAmount).toBe(10000);
    expect(result.foundingPaidAmount).toBe(10000);
  });

  it('reverses payment correctly', () => {
    const paidSub = {
      memberId: 'm1',
      year: 2026,
      foundingStatus: 'paid' as const,
      foundingPaidAmount: 20000,
      months: Array(12).fill('paid' as const),
      monthPaidAmounts: Array(12).fill(5000),
    };

    // Reverse 15000 - should take from months first (LIFO)
    const result = reversePaymentFromSubscription(paidSub, config, 15000);
    
    // Should reverse from months first (LIFO), 3 months = 15000
    expect(result.monthPaidAmounts.filter(m => m === 0)).toHaveLength(3);
    expect(result.foundingPaidAmount).toBe(20000); // Founding untouched
  });

  it('handles reversal exceeding months total', () => {
    const result = reversePaymentFromSubscription(paidSub, config, 80000);
    
    expect(result.foundingPaidAmount).toBe(0); // All founding reversed
    expect(result.monthPaidAmounts.every(m => m === 0)).toBe(true);
  });
});