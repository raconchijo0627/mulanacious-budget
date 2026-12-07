/**
 * Data layer - in-memory demo state and account state synchronized to the API
 */

import { fmt, dom, dateUtils } from './utils.js';
import { apiRequest } from './api-client.js';

const STORAGE_KEY = 'app-family-budget:v1';
const STORAGE_VERSION = 1;

// Default categories with icons (Lucide names) and colors
const DEFAULT_CATEGORIES = [
  // Expense categories
  { id: 'c1', name: 'Housing', type: 'expense', icon: 'home', color: '#3B82F6', budget: null, order: 1 },
  { id: 'c2', name: 'Food & Dining', type: 'expense', icon: 'utensils', color: '#22C55E', budget: null, order: 2 },
  { id: 'c3', name: 'Transportation', type: 'expense', icon: 'car', color: '#F97316', budget: null, order: 3 },
  { id: 'c4', name: 'Utilities', type: 'expense', icon: 'zap', color: '#A855F7', budget: null, order: 4 },
  { id: 'c5', name: 'Entertainment', type: 'expense', icon: 'film', color: '#EC4899', budget: null, order: 5 },
  { id: 'c6', name: 'Shopping', type: 'expense', icon: 'shopping-bag', color: '#F43F5E', budget: null, order: 6 },
  { id: 'c7', name: 'Healthcare', type: 'expense', icon: 'heart-pulse', color: '#06B6D4', budget: null, order: 7 },
  { id: 'c8', name: 'Education', type: 'expense', icon: 'graduation-cap', color: '#8B5CF6', budget: null, order: 8 },
  { id: 'c9', name: 'Personal Care', type: 'expense', icon: 'sparkles', color: '#F97316', budget: null, order: 9 },
  { id: 'c10', name: 'Gifts & Donations', type: 'expense', icon: 'gift', color: '#EAB308', budget: null, order: 10 },
  // Income categories
  { id: 'c11', name: 'Salary', type: 'income', icon: 'briefcase', color: '#10B981', budget: null, order: 11 },
  { id: 'c12', name: 'Freelance', type: 'income', icon: 'laptop', color: '#06B6D4', budget: null, order: 12 },
  { id: 'c13', name: 'Investments', type: 'income', icon: 'trending-up', color: '#8B5CF6', budget: null, order: 13 },
  { id: 'c14', name: 'Gifts Received', type: 'income', icon: 'gift', color: '#EAB308', budget: null, order: 14 },
  { id: 'c15', name: 'Other Income', type: 'income', icon: 'plus-circle', color: '#64748B', budget: null, order: 15 }
];

// Default family members - start with just one primary member
const DEFAULT_MEMBERS = [
  { id: 'm1', name: 'You', color: '#0EA5E9', isPrimary: true, avatar: null }
];

// Default settings
const DEFAULT_SETTINGS = {
  currency: 'PHP',
  timezone: 'Asia/Manila',
  monthStart: 1,
  theme: 'system', // 'light', 'dark', 'system'
  familyMode: true,
  language: 'en-US',
  onboardingComplete: false
};

// Current date for demo data generation (module-level for both functions)
const now = new Date();

// Generate realistic demo transactions for the last 3 months
function generateDemoTransactions() {
  const transactions = [];
  const members = DEFAULT_MEMBERS;
  const expenseCategories = DEFAULT_CATEGORIES.filter(c => c.type === 'expense');
  const incomeCategories = DEFAULT_CATEGORIES.filter(c => c.type === 'income');

  // Helper to add transactions for a specific month
  const addMonthTransactions = (monthOffset, incomeBase, expenseMultiplier) => {
    const monthDate = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
    const daysInMonth = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0).getDate();

    // Add income transactions (1-3 per month)
    const incomeCount = 1 + Math.floor(Math.random() * 3);
    for (let i = 0; i < incomeCount; i++) {
      const day = 1 + Math.floor(Math.random() * 5); // Early in month
      const category = incomeCategories[Math.floor(Math.random() * incomeCategories.length)];
      const member = members[Math.floor(Math.random() * members.length)];
      const amount = incomeBase * (0.8 + Math.random() * 0.4); // ±20%
      const date = new Date(monthDate.getFullYear(), monthDate.getMonth(), day);
      transactions.push({
        id: fmt.id(),
        memberId: member.id,
        categoryId: category.id,
        amount: Math.round(amount * 100) / 100,
        date: date.toISOString().split('T')[0],
        note: category.name === 'Salary' ? 'Monthly salary' : `${category.name} income`,
        createdAt: date.toISOString()
      });
    }

    // Add expense transactions (15-30 per month)
    const expenseCount = 15 + Math.floor(Math.random() * 15);
    for (let i = 0; i < expenseCount; i++) {
      const day = 1 + Math.floor(Math.random() * daysInMonth);
      const category = expenseCategories[Math.floor(Math.random() * expenseCategories.length)];
      const member = members[Math.floor(Math.random() * members.length)];

      // Realistic amounts per category
      let baseAmount;
      switch (category.id) {
        case 'c1': baseAmount = 1500 + Math.random() * 500; break; // Housing
        case 'c2': baseAmount = 50 + Math.random() * 100; break; // Food
        case 'c3': baseAmount = 30 + Math.random() * 80; break; // Transport
        case 'c4': baseAmount = 100 + Math.random() * 150; break; // Utilities
        case 'c5': baseAmount = 20 + Math.random() * 80; break; // Entertainment
        case 'c6': baseAmount = 30 + Math.random() * 120; break; // Shopping
        case 'c7': baseAmount = 50 + Math.random() * 200; break; // Healthcare
        case 'c8': baseAmount = 100 + Math.random() * 300; break; // Education
        case 'c9': baseAmount = 20 + Math.random() * 60; break; // Personal
        case 'c10': baseAmount = 25 + Math.random() * 75; break; // Gifts
        default: baseAmount = 50 + Math.random() * 100;
      }

      const amount = baseAmount * expenseMultiplier;
      const date = new Date(monthDate.getFullYear(), monthDate.getMonth(), day);
      const notes = {
        'c1': ['Rent', 'Mortgage', 'HOA fees', 'Property tax'],
        'c2': ['Groceries', 'Restaurant', 'Coffee', 'Takeout', 'Meal prep'],
        'c3': ['Gas', 'Uber/Lyft', 'Car maintenance', 'Parking', 'Insurance'],
        'c4': ['Electric', 'Water', 'Internet', 'Phone', 'Gas bill'],
        'c5': ['Movie tickets', 'Streaming', 'Concert', 'Games', 'Hobby'],
        'c6': ['Clothing', 'Amazon', 'Home goods', 'Electronics', 'Gifts'],
        'c7': ['Doctor visit', 'Pharmacy', 'Dental', 'Vision', 'Therapy'],
        'c8': ['Tuition', 'Books', 'Courses', 'Supplies', 'Training'],
        'c9': ['Haircut', 'Gym', 'Spa', 'Skincare', 'Wellness'],
        'c10': ['Birthday gift', 'Charity', 'Wedding gift', 'Holiday', 'Donation']
      };
      const note = notes[category.id]?.[Math.floor(Math.random() * (notes[category.id]?.length || 1))] || category.name;

      transactions.push({
        id: fmt.id(),
        memberId: member.id,
        categoryId: category.id,
        amount: -Math.round(amount * 100) / 100, // Negative for expenses
        date: date.toISOString().split('T')[0],
        note,
        createdAt: date.toISOString()
      });
    }
  };

  // Current month (partial)
  addMonthTransactions(0, 5000, 0.7);
  // Last month (full)
  addMonthTransactions(-1, 5000, 1.0);
  // Two months ago (full)
  addMonthTransactions(-2, 5000, 1.1);

  // Sort by date descending
  return transactions.sort((a, b) => new Date(b.date) - new Date(a.date));
}

// Generate demo goals
function generateDemoGoals() {
  return [
    {
      id: 'g1',
      name: 'Emergency Fund',
      target: 15000,
      current: 8500,
      deadline: new Date(now.getFullYear() + 1, now.getMonth(), 1).toISOString().split('T')[0],
      memberId: 'm1',
      createdAt: new Date(now.getFullYear(), now.getMonth() - 6, 1).toISOString()
    },
    {
      id: 'g2',
      name: 'Family Vacation',
      target: 5000,
      current: 2200,
      deadline: new Date(now.getFullYear(), now.getMonth() + 4, 1).toISOString().split('T')[0],
      memberId: 'm1',
      createdAt: new Date(now.getFullYear(), now.getMonth() - 2, 1).toISOString()
    },
    {
      id: 'g3',
      name: 'New Car Down Payment',
      target: 8000,
      current: 3000,
      deadline: new Date(now.getFullYear() + 1, now.getMonth() + 6, 1).toISOString().split('T')[0],
      memberId: 'm2',
      createdAt: new Date(now.getFullYear(), now.getMonth() - 4, 1).toISOString()
    }
  ];
}

// Empty/blank default data for first-time users
const EMPTY_DATA = {
  version: STORAGE_VERSION,
  settings: { ...DEFAULT_SETTINGS, onboardingComplete: false },
  members: [...DEFAULT_MEMBERS],
  categories: JSON.parse(JSON.stringify(DEFAULT_CATEGORIES)),
  transactions: [],
  goals: [],
  budgets: []
};

// Demo data (full featured)
const DEMO_DATA = {
  version: STORAGE_VERSION,
  settings: { ...DEFAULT_SETTINGS, onboardingComplete: true },
  members: [
    { id: 'm1', name: 'You', color: '#0EA5E9', isPrimary: true, avatar: null },
    { id: 'm2', name: 'Partner', color: '#F97316', isPrimary: false, avatar: null },
    { id: 'm3', name: 'Child', color: '#22C55E', isPrimary: false, avatar: null }
  ],
  categories: JSON.parse(JSON.stringify(DEFAULT_CATEGORIES)),
  transactions: generateDemoTransactions(),
  goals: generateDemoGoals(),
  budgets: []
};

// Default data - now starts empty for better onboarding
const DEFAULT_DATA = EMPTY_DATA;

/**
 * Data module - stores demo data in memory and account data through the API
 */
export const Data = {
  mode: 'local',
  state: null,
  revision: 0,
  profileId: null,
  saveQueue: Promise.resolve(),

  startDemo() {
    this.mode = 'demo';
    this.revision = 0;
    this.profileId = null;
    this.state = JSON.parse(JSON.stringify(DEMO_DATA));
    this.state.settings.currency = 'PHP';
    this.state.settings.timezone = 'Asia/Manila';
    this.state.transactions.forEach(transaction => {
      transaction.visibility = 'shared';
      transaction.source ||= 'Demo';
    });
    this.state.goals.forEach(goal => { goal.visibility = 'shared'; });
    return this.state;
  },

  startAccount(snapshot, profileId = null) {
    this.mode = 'account';
    this.revision = Number(snapshot.revision) || 0;
    this.profileId = profileId;
    this.state = JSON.parse(JSON.stringify(snapshot));
    return this.state;
  },

  stopDemo() {
    if (this.mode === 'demo') {
      this.state = null;
      this.mode = 'local';
    }
  },

  commit(state, result) {
    const saved = this.save(state);
    return saved instanceof Promise ? saved.then(() => result) : result;
  },

  /**
   * Load the active in-memory state or legacy local data
   * @returns {object} Complete app state
   */
  load() {
    if (this.mode === 'demo' || this.mode === 'account') {
      if (!this.state) throw new Error('The active budget data has not been initialized.');
      return JSON.parse(JSON.stringify(this.state));
    }
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return this.reset();
      }
      const parsed = JSON.parse(raw);
      // Migration logic for future versions
      if (parsed.version !== STORAGE_VERSION) {
        return this.migrate(parsed);
      }
      return parsed;
    } catch (e) {
      console.error('Failed to load data:', e);
      return this.reset();
    }
  },

  /**
   * Save data to memory, the account API, or legacy local storage
   * @param {object} state - Complete app state
   * @returns {boolean} Success status
   */
  save(state) {
    if (this.mode === 'demo') {
      this.state = state;
      return true;
    }
    if (this.mode === 'account') {
      const snapshot = JSON.parse(JSON.stringify(state));
      const save = this.saveQueue.then(async () => {
        const response = await apiRequest('data', {
          method: 'PUT',
          body: { ...snapshot, revision: this.revision }
        });
        const canonical = response.snapshot || response.data || response;
        this.state = JSON.parse(JSON.stringify(canonical));
        this.revision = Number(canonical.revision) || this.revision + 1;
        return true;
      });
      this.saveQueue = save.catch(() => {});
      return save;
    }
    try {
      const dataToSave = {
        ...state,
        version: STORAGE_VERSION,
        lastSaved: new Date().toISOString()
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(dataToSave));
      return true;
    } catch (e) {
      if (e.name === 'QuotaExceededError') {
        console.error('localStorage quota exceeded');
        // Could trigger a toast here via event
        window.dispatchEvent(new CustomEvent('storage-quota-exceeded'));
      }
      return false;
    }
  },

  /**
   * Reset to default data
   * @returns {object} Default data
   */
  reset() {
    if (this.mode === 'demo') return this.startDemo();
    if (this.mode === 'account') {
      throw new Error('Account data cannot be reset from this browser action.');
    }
    const data = JSON.parse(JSON.stringify(DEFAULT_DATA));
    this.save(data);
    return data;
  },

  /**
   * Migrate data from older version
   * @param {object} oldData - Old data structure
   * @returns {object} Migrated data
   */
  migrate(oldData) {
    console.log('Migrating data from version', oldData.version, 'to', STORAGE_VERSION);
    // Future migrations would go here
    const newData = { ...DEFAULT_DATA, ...oldData, version: STORAGE_VERSION };
    this.save(newData);
    return newData;
  },

  /**
   * Export all data as JSON string
   * @returns {string} JSON string
   */
  export() {
    const data = this.load();
    return JSON.stringify(data, null, 2);
  },

  /**
   * Import data from JSON string
   * @param {string} json - JSON string
   * @returns {boolean} Success status
   */
  import(json) {
    if (this.mode === 'account') {
      const parsed = JSON.parse(json);
      this.validateImport(parsed);
      return apiRequest('data/import', { method: 'POST', body: { data: parsed } }).then(response => {
        const canonical = response.snapshot || response.data || response;
        this.state = JSON.parse(JSON.stringify(canonical));
        this.revision = Number(canonical.revision) || this.revision + 1;
        return true;
      });
    }
    try {
      const parsed = JSON.parse(json);
      this.validateImport(parsed);
      // Ensure version
      parsed.version = STORAGE_VERSION;
      return this.commit(parsed, true);
    } catch (e) {
      console.error('Import failed:', e);
      return false;
    }
  },

  validateImport(parsed) {
    if (!parsed || typeof parsed !== 'object' ||
        !Array.isArray(parsed.transactions) || !Array.isArray(parsed.categories) ||
        !Array.isArray(parsed.members) || !Array.isArray(parsed.goals) ||
        !parsed.settings || typeof parsed.settings !== 'object') {
      throw new Error('Invalid budget backup format.');
    }
  },

  // ==================== CATEGORIES ====================

  getCategories() {
    return this.load().categories;
  },

  getCategory(id) {
    return this.load().categories.find(c => c.id === id);
  },

  getBudgets() {
    return this.load().budgets || [];
  },

  setBudget(categoryId, amount, visibility = 'shared') {
    if (visibility !== 'private') {
      const data = this.load();
      const category = data.categories.find(item => item.id === categoryId);
      if (!category) return null;
      category.budget = amount === '' ? null : amount;
      data.budgets = (data.budgets || []).filter(budget =>
        !(budget.categoryId === categoryId && budget.visibility === 'private' &&
          (!budget.createdByProfileId || budget.createdByProfileId === this.profileId))
      );
      return this.commit(data, category);
    }
    const data = this.load();
    data.budgets ||= [];
    const existing = data.budgets.find(budget =>
      budget.categoryId === categoryId &&
      budget.visibility === 'private' &&
      (!budget.createdByProfileId || budget.createdByProfileId === this.profileId)
    );
    if (amount === null || amount === undefined || amount === '') {
      if (!existing) return true;
      data.budgets = data.budgets.filter(budget => budget.id !== existing.id);
      return this.commit(data, true);
    }
    if (existing) {
      existing.amount = Number(amount);
      return this.commit(data, existing);
    }
    const member = data.members.find(item => item.profileId === this.profileId) ||
      data.members.find(item => item.isPrimary) || data.members[0];
    const budget = {
      id: fmt.id(),
      categoryId,
      amount: Number(amount),
      visibility: 'private',
      memberId: member?.id || null,
      createdByProfileId: this.profileId
    };
    data.budgets.push(budget);
    return this.commit(data, budget);
  },

  getCategoriesByType(type) {
    return this.load().categories.filter(c => c.type === type).sort((a, b) => a.order - b.order);
  },

  addCategory(category) {
    const data = this.load();
    const newCategory = {
      id: fmt.id(),
      name: category.name,
      type: category.type,
      icon: category.icon || 'tag',
      color: category.color || '#64748B',
      budget: category.type === 'expense' ? (category.budget || null) : null,
      order: data.categories.length + 1
    };
    data.categories.push(newCategory);
    return this.commit(data, newCategory);
  },

  updateCategory(id, updates) {
    const data = this.load();
    const index = data.categories.findIndex(c => c.id === id);
    if (index === -1) return null;
    data.categories[index] = { ...data.categories[index], ...updates };
    return this.commit(data, data.categories[index]);
  },

  deleteCategory(id) {
    const data = this.load();
    // Check if category has transactions
    const hasTransactions = data.transactions.some(t => t.categoryId === id);
    if (hasTransactions) {
      throw new Error('Cannot delete category with existing transactions');
    }
    data.categories = data.categories.filter(c => c.id !== id);
    // Reorder remaining
    data.categories.forEach((c, i) => { c.order = i + 1; });
    return this.commit(data, true);
  },

  reorderCategories(categoryIds) {
    const data = this.load();
    const reordered = categoryIds.map((id, index) => {
      const cat = data.categories.find(c => c.id === id);
      if (cat) return { ...cat, order: index + 1 };
      return null;
    }).filter(Boolean);
    // Add any missing categories at the end
    const existingIds = new Set(categoryIds);
    data.categories.filter(c => !existingIds.has(c.id)).forEach(c => reordered.push({ ...c, order: reordered.length + 1 }));
    data.categories = reordered;
    return this.commit(data, true);
  },

  // ==================== TRANSACTIONS ====================

  getTransactions() {
    return this.load().transactions;
  },

  getTransaction(id) {
    const seriesId = id.split('::', 1)[0];
    return this.load().transactions.find(t => t.id === seriesId);
  },

  getTransactionsByMonth(monthKey, monthStart = 1) {
    const data = this.load();
    const [periodYear, periodMonth] = monthKey.split('-').map(Number);
    return data.transactions.flatMap(transaction => {
      if (!transaction.repeatMonthly) {
        return dateUtils.inMonth(transaction.date, monthKey, monthStart) ? [transaction] : [];
      }

      const [, , day] = transaction.date.split('-').map(Number);
      const monthOffset = day < monthStart ? 1 : 0;
      const occurrenceMonth = new Date(Date.UTC(periodYear, periodMonth - 1 + monthOffset, 1));
      const year = occurrenceMonth.getUTCFullYear();
      const month = occurrenceMonth.getUTCMonth();
      const occurrenceDay = Math.min(day, new Date(Date.UTC(year, month + 1, 0)).getUTCDate());
      const occurrenceDate = `${year}-${String(month + 1).padStart(2, '0')}-${String(occurrenceDay).padStart(2, '0')}`;
      if (occurrenceDate < transaction.date || !dateUtils.inMonth(occurrenceDate, monthKey, monthStart)) return [];

      return [{
        ...transaction,
        id: occurrenceDate === transaction.date ? transaction.id : `${transaction.id}::${occurrenceDate}`,
        date: occurrenceDate,
        recurringSourceId: transaction.id,
        isRecurringOccurrence: occurrenceDate !== transaction.date
      }];
    });
  },

  getTransactionsByMember(memberId) {
    const data = this.load();
    return data.transactions.filter(t => t.memberId === memberId);
  },

  getTransactionsByCategory(categoryId) {
    const data = this.load();
    return data.transactions.filter(t => t.categoryId === categoryId);
  },

  addTransaction(transaction) {
    const data = this.load();
    const newTransaction = {
      id: fmt.id(),
      memberId: transaction.memberId,
      categoryId: transaction.categoryId,
      amount: Number(transaction.amount),
      date: transaction.date,
      source: transaction.source || '',
      note: transaction.note || '',
      repeatMonthly: Boolean(transaction.repeatMonthly),
      visibility: transaction.visibility === 'private' ? 'private' : 'shared',
      createdAt: new Date().toISOString()
    };
    data.transactions.unshift(newTransaction); // Add to beginning (newest first)
    return this.commit(data, newTransaction);
  },

  updateTransaction(id, updates) {
    const data = this.load();
    const seriesId = id.split('::', 1)[0];
    const index = data.transactions.findIndex(t => t.id === seriesId);
    if (index === -1) return null;
    data.transactions[index] = { ...data.transactions[index], ...updates };
    return this.commit(data, data.transactions[index]);
  },

  deleteTransaction(id) {
    const data = this.load();
    const seriesId = id.split('::', 1)[0];
    data.transactions = data.transactions.filter(t => t.id !== seriesId);
    return this.commit(data, true);
  },

  // Get monthly totals by category
  getCategoryTotals(monthKey, monthStart = 1) {
    const transactions = this.getTransactionsByMonth(monthKey, monthStart).filter(t => t.visibility !== 'private');
    const totals = {};
    transactions.forEach(t => {
      if (!totals[t.categoryId]) {
        totals[t.categoryId] = { income: 0, expense: 0 };
      }
      if (t.amount > 0) {
        totals[t.categoryId].income += t.amount;
      } else {
        totals[t.categoryId].expense += Math.abs(t.amount);
      }
    });
    return totals;
  },

  // Get monthly income/expense totals
  getIncomeExpense(monthKey, monthStart = 1) {
    const transactions = this.getTransactionsByMonth(monthKey, monthStart).filter(t => t.visibility !== 'private');
    let income = 0;
    let expense = 0;
    transactions.forEach(t => {
      if (t.amount > 0) income += t.amount;
      else expense += Math.abs(t.amount);
    });
    return { income, expense, net: income - expense };
  },

  // Get monthly totals by member
  getMemberTotals(monthKey, monthStart = 1) {
    const transactions = this.getTransactionsByMonth(monthKey, monthStart).filter(t => t.visibility !== 'private');
    const totals = {};
    transactions.forEach(t => {
      if (!totals[t.memberId]) {
        totals[t.memberId] = { income: 0, expense: 0 };
      }
      if (t.amount > 0) {
        totals[t.memberId].income += t.amount;
      } else {
        totals[t.memberId].expense += Math.abs(t.amount);
      }
    });
    return totals;
  },

  // ==================== GOALS ====================

  getGoals() {
    return this.load().goals;
  },

  getGoal(id) {
    return this.load().goals.find(g => g.id === id);
  },

  getGoalsByMember(memberId) {
    return this.load().goals.filter(g => g.memberId === memberId);
  },

  addGoal(goal) {
    const data = this.load();
    const newGoal = {
      id: fmt.id(),
      name: goal.name,
      target: Number(goal.target),
      current: Number(goal.current) || 0,
      deadline: goal.deadline,
      memberId: goal.memberId,
      visibility: goal.visibility === 'private' ? 'private' : 'shared',
      createdAt: new Date().toISOString()
    };
    data.goals.push(newGoal);
    return this.commit(data, newGoal);
  },

  updateGoal(id, updates) {
    const data = this.load();
    const index = data.goals.findIndex(g => g.id === id);
    if (index === -1) return null;
    data.goals[index] = { ...data.goals[index], ...updates };
    return this.commit(data, data.goals[index]);
  },

  deleteGoal(id) {
    const data = this.load();
    data.goals = data.goals.filter(g => g.id !== id);
    return this.commit(data, true);
  },

  // Add progress to goal
  addGoalProgress(id, amount) {
    const data = this.load();
    const goal = data.goals.find(g => g.id === id);
    if (!goal) return null;
    goal.current = Math.min(goal.target, goal.current + Number(amount));
    return this.commit(data, goal);
  },

  // ==================== MEMBERS ====================

  getMembers() {
    return this.load().members;
  },

  getMember(id) {
    return this.load().members.find(m => m.id === id);
  },

  getPrimaryMember() {
    return this.load().members.find(m => m.isPrimary) || this.load().members[0];
  },

  addMember(member) {
    const data = this.load();
    const newMember = {
      id: fmt.id(),
      name: member.name,
      color: member.color || '#64748B',
      isPrimary: false,
      avatar: member.avatar || null
    };
    data.members.push(newMember);
    return this.commit(data, newMember);
  },

  updateMember(id, updates) {
    const data = this.load();
    const index = data.members.findIndex(m => m.id === id);
    if (index === -1) return null;
    // Prevent removing primary status from last primary
    if (updates.isPrimary === false && data.members[index].isPrimary) {
      const otherPrimary = data.members.find(m => m.id !== id && m.isPrimary);
      if (!otherPrimary) {
        throw new Error('At least one primary member required');
      }
    }
    data.members[index] = { ...data.members[index], ...updates };
    return this.commit(data, data.members[index]);
  },

  deleteMember(id) {
    const data = this.load();
    const member = data.members.find(m => m.id === id);
    if (!member) return false;
    if (member.isPrimary) {
      throw new Error('Cannot delete primary member');
    }
    // Check if member has transactions or goals
    const hasTransactions = data.transactions.some(t => t.memberId === id);
    const hasGoals = data.goals.some(g => g.memberId === id);
    if (hasTransactions || hasGoals) {
      throw new Error('Cannot delete member with existing data');
    }
    data.members = data.members.filter(m => m.id !== id);
    return this.commit(data, true);
  },

  // ==================== SETTINGS ====================

  getSettings() {
    return this.load().settings;
  },

  updateSettings(updates) {
    const data = this.load();
    data.settings = { ...data.settings, ...updates };
    return this.commit(data, data.settings);
  },

  // ==================== COMPUTED ====================

  /**
   * Get dashboard summary for a month
   * @param {string} monthKey - YYYY-MM
   * @param {number} monthStart - Month start day
   * @returns {object} Summary data
   */
  getDashboardSummary(monthKey, monthStart = 1) {
    const { income, expense, net } = this.getIncomeExpense(monthKey, monthStart);
    const categoryTotals = this.getCategoryTotals(monthKey, monthStart);
    const categories = this.getCategories();

    // Top expense categories
    const topExpenses = categories
      .filter(c => c.type === 'expense')
      .map(c => ({
        ...c,
        spent: categoryTotals[c.id]?.expense || 0,
        budget: c.budget,
        percent: c.budget ? fmt.percent(categoryTotals[c.id]?.expense || 0, c.budget) : 0
      }))
      .sort((a, b) => b.spent - a.spent)
      .slice(0, 5);

    // Active goals
    const goals = this.getGoals().filter(g => g.current < g.target);

    return {
      income,
      expense,
      net,
      savingsRate: income > 0 ? fmt.percent(net, income) : 0,
      topExpenses,
      goals
    };
  },

  /**
   * Get insights data for charts
   * @param {number} months - Number of months to include
   * @param {number} monthStart - Month start day
   * @returns {object} Chart data
   */
  getInsightsData(months = 6, monthStart = 1) {
    const data = this.load();
    const monthKeys = fmt.monthKeys(months, monthStart, data.settings.timezone || 'Asia/Manila').reverse(); // Oldest first
    const categories = this.getCategories();
    const expenseCategories = categories.filter(c => c.type === 'expense');
    const members = this.getMembers();

    // Monthly income/expense
    const monthly = monthKeys.map(key => {
      const { income, expense, net } = this.getIncomeExpense(key, monthStart);
      return { month: key, income, expense, net };
    });

    // Category breakdown (current month)
    const currentMonth = monthKeys[monthKeys.length - 1];
    const catTotals = this.getCategoryTotals(currentMonth, monthStart);
    const categoryBreakdown = expenseCategories
      .map(c => ({
        name: c.name,
        color: c.color,
        icon: c.icon,
        amount: catTotals[c.id]?.expense || 0
      }))
      .filter(c => c.amount > 0)
      .sort((a, b) => b.amount - a.amount);

    // Member comparison (current month)
    const memberTotals = this.getMemberTotals(currentMonth, monthStart);
    const memberComparison = members.map(m => ({
      name: m.name,
      color: m.color,
      income: memberTotals[m.id]?.income || 0,
      expense: memberTotals[m.id]?.expense || 0
    }));

    // Net worth trend (cumulative)
    let cumulativeNet = 0;
    const netWorthTrend = monthKeys.map(key => {
      const { net } = this.getIncomeExpense(key, monthStart);
      cumulativeNet += net;
      return { month: key, netWorth: cumulativeNet };
    });

    return {
      monthly,
      categoryBreakdown,
      memberComparison,
      netWorthTrend
    };
  },

  /**
   * Check storage usage
   * @returns {object} Usage info
   */
  getStorageInfo() {
    if (this.mode !== 'local') {
      return { used: 0, quota: 0, percent: 0, available: 0 };
    }
    try {
      const data = localStorage.getItem(STORAGE_KEY);
      const used = data ? new Blob([data]).size : 0;
      const quota = 5 * 1024 * 1024; // ~5MB estimate
      return {
        used,
        quota,
        percent: fmt.percent(used, quota),
        available: quota - used
      };
    } catch {
      return { used: 0, quota: 0, percent: 0, available: 0 };
    }
  }
};

// Listen for storage quota exceeded
window.addEventListener('storage-quota-exceeded', () => {
  if (window.Toast) {
    window.Toast.error('Storage full — please export and clear old data');
  }
});

// Make Data available globally for debugging
window.Data = Data;