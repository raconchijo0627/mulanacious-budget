/**
 * Transactions View - List, add, edit, delete transactions
 */

import { fmt, dom, dateUtils, escapeHTML } from '../utils.js';
import { Modal } from '../components/modal.js';
import { Toast } from '../components/toast.js';
import { Data } from '../data.js';

export class TransactionsView {
  constructor(app) {
    this.app = app;
    this.transactions = [];
    this.filteredTransactions = [];
    this.filters = {
      type: 'all',
      category: 'all',
      member: 'all',
      search: '',
      sort: 'date-desc'
    };
    this.currentPage = 1;
    this.pageSize = 20;
  }

  /**
   * Render transactions view
   * @param {HTMLElement} container - Container element
   * @param {string} monthKey - Current month key
   * @param {string|null} memberFilter - Member filter
   */
  render(container, monthKey, memberFilter) {
    this._loadTransactions(monthKey, memberFilter);
    this._applyFilters();

    container.innerHTML = this._getHTML();
    this._bindEvents(container);
    this._renderTransactionList();
  }

  /**
   * Load transactions for current month/filter
   * @private
   */
  _loadTransactions(monthKey, memberFilter) {
    const settings = this.app.getSettings();
    this.transactions = Data.getTransactionsByMonth(monthKey, settings.monthStart);

    // Apply member filter from app state
    if (memberFilter) {
      this.transactions = this.transactions.filter(t => t.memberId === memberFilter);
    }
  }

  /**
   * Apply filters to transactions
   * @private
   */
  _applyFilters() {
    let filtered = [...this.transactions];

    // Type filter
    if (this.filters.type !== 'all') {
      filtered = filtered.filter(t => {
        const cat = Data.getCategory(t.categoryId);
        return cat?.type === this.filters.type;
      });
    }

    // Category filter
    if (this.filters.category !== 'all') {
      filtered = filtered.filter(t => t.categoryId === this.filters.category);
    }

    // Member filter
    if (this.filters.member !== 'all') {
      filtered = filtered.filter(t => t.memberId === this.filters.member);
    }

    // Search filter
    if (this.filters.search) {
      const search = this.filters.search.toLowerCase();
      filtered = filtered.filter(t => {
        const cat = Data.getCategory(t.categoryId);
        const member = Data.getMember(t.memberId);
        return (
          t.note?.toLowerCase().includes(search) ||
          cat?.name?.toLowerCase().includes(search) ||
          member?.name?.toLowerCase().includes(search)
        );
      });
    }

    // Sort
    filtered.sort((a, b) => {
      switch (this.filters.sort) {
        case 'date-desc': return new Date(b.date) - new Date(a.date);
        case 'date-asc': return new Date(a.date) - new Date(b.date);
        case 'amount-desc': return Math.abs(b.amount) - Math.abs(a.amount);
        case 'amount-asc': return Math.abs(a.amount) - Math.abs(b.amount);
        case 'category': {
          const catA = Data.getCategory(a.categoryId)?.name || '';
          const catB = Data.getCategory(b.categoryId)?.name || '';
          return catA.localeCompare(catB);
        }
        default: return 0;
      }
    });

    this.filteredTransactions = filtered;
    this.currentPage = 1;
  }

  /**
   * Generate transactions view HTML
   * @private
   */
  _getHTML() {
    const settings = this.app.getSettings();
    const canCreate = Data.mode !== 'account' || this.app.currentRole !== 'Viewer';
    const categories = Data.getCategories();
    const members = Data.getMembers();
    const expenseCategories = categories.filter(c => c.type === 'expense');
    const incomeCategories = categories.filter(c => c.type === 'income');

    const { income, expense, net } = Data.getIncomeExpense(this.app.currentMonthKey, settings.monthStart);

    return `
      <div class="space-y-6" data-view="transactions">
        <!-- Header -->
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 class="text-2xl font-black text-slate-900 dark:text-slate-100">Transactions</h1>
            <p class="text-slate-500 dark:text-slate-400 mt-1">${this.filteredTransactions.length} transactions • ${this.app.formatCurrency(income)} in / ${this.app.formatCurrency(expense)} out</p>
          </div>
          ${canCreate ? `<button class="btn btn-primary" data-action="add-transaction" data-tour="add-transaction" title="Add a new income or expense transaction (shortcut: T)">
            <i data-lucide="plus" class="w-4 h-4"></i>
            <span>Add Transaction</span>
          </button>` : ''}
        </div>

        <!-- Filter Bar -->
        <div class="filter-bar" role="search" aria-label="Transaction filters">
          <div class="filter-group search-field flex-1 min-w-[200px]">
            <label for="filter-search" class="sr-only">Search transactions</label>
            <i data-lucide="search" class="search-icon w-4 h-4 text-slate-400" aria-hidden="true"></i>
            <input type="search" id="filter-search" class="form-input pl-10" placeholder="Search note, category, member..." value="${this.filters.search}" aria-label="Search transactions">
          </div>
          <div class="filter-group">
            <label for="filter-type" class="sr-only">Type</label>
            <select id="filter-type" class="form-select form-select-sm" aria-label="Filter by type">
              <option value="all">All Types</option>
              <option value="income" ${this.filters.type === 'income' ? 'selected' : ''}>Income</option>
              <option value="expense" ${this.filters.type === 'expense' ? 'selected' : ''}>Expenses</option>
            </select>
          </div>
          <div class="filter-group">
            <label for="filter-category" class="sr-only">Category</label>
            <select id="filter-category" class="form-select form-select-sm" aria-label="Filter by category">
              <option value="all">All Categories</option>
              <optgroup label="Income">
                ${incomeCategories.map(c => `<option value="${escapeHTML(c.id)}" ${this.filters.category === c.id ? 'selected' : ''}>${escapeHTML(c.name)}</option>`).join('')}
              </optgroup>
              <optgroup label="Expenses">
                ${expenseCategories.map(c => `<option value="${escapeHTML(c.id)}" ${this.filters.category === c.id ? 'selected' : ''}>${escapeHTML(c.name)}</option>`).join('')}
              </optgroup>
            </select>
          </div>
          <div class="filter-group">
            <label for="filter-member" class="sr-only">Member</label>
            <select id="filter-member" class="form-select form-select-sm" aria-label="Filter by member">
              <option value="all">All Members</option>
              ${members.map(m => `<option value="${escapeHTML(m.id)}" ${this.filters.member === m.id ? 'selected' : ''}>${escapeHTML(m.name)}</option>`).join('')}
            </select>
          </div>
          <div class="filter-group">
            <label for="filter-sort" class="sr-only">Sort</label>
            <select id="filter-sort" class="form-select form-select-sm" aria-label="Sort transactions">
              <option value="date-desc" ${this.filters.sort === 'date-desc' ? 'selected' : ''}>Newest First</option>
              <option value="date-asc" ${this.filters.sort === 'date-asc' ? 'selected' : ''}>Oldest First</option>
              <option value="amount-desc" ${this.filters.sort === 'amount-desc' ? 'selected' : ''}>Amount: High to Low</option>
              <option value="amount-asc" ${this.filters.sort === 'amount-asc' ? 'selected' : ''}>Amount: Low to High</option>
              <option value="category" ${this.filters.sort === 'category' ? 'selected' : ''}>Category A-Z</option>
            </select>
          </div>
        </div>

        <!-- Transaction List -->
        <section class="card" aria-labelledby="transactions-list-title">
          <div id="transactions-list" class="divide-y divide-slate-200">
            <!-- Transactions rendered here -->
          </div>
          <div id="empty-state" class="empty-state" hidden aria-live="polite">
            <i id="empty-state-icon" data-lucide="receipt-text" class="text-slate-400" aria-hidden="true"></i>
            <h3 id="empty-state-title">No transactions yet</h3>
            <p id="empty-state-message">Add your first transaction to start tracking your budget.</p>
            <div id="empty-state-actions">
              ${canCreate ? `<button class="btn btn-primary" data-action="add-transaction" data-tour="add-transaction">
                <i data-lucide="plus" class="w-4 h-4"></i>
                Add Transaction
              </button>` : ''}
            </div>
          </div>
          <!-- Pagination -->
          <div id="pagination" class="p-4 border-t border-slate-200 flex items-center justify-between" style="display: none;">
            <p class="text-sm text-slate-500" id="pagination-info"></p>
            <div class="flex gap-2">
              <button class="btn btn-secondary btn-sm" data-action="prev-page" disabled aria-label="Previous page">
                <i data-lucide="chevron-left" class="w-4 h-4"></i>
              </button>
              <button class="btn btn-secondary btn-sm" data-action="next-page" disabled aria-label="Next page">
                <i data-lucide="chevron-right" class="w-4 h-4"></i>
              </button>
            </div>
          </div>
        </section>

      </div>
    `;
  }

  /**
   * Bind event listeners
   * @private
   */
  _bindEvents(container) {
    // Add transaction button
    container.querySelectorAll('[data-action="add-transaction"]').forEach(btn => {
      btn.addEventListener('click', () => this.openAddModal());
    });
    container.querySelector('[data-action="clear-filters"]')?.addEventListener('click', () => {
      this.filters = { type: 'all', category: 'all', member: 'all', search: '', sort: 'date-desc' };
      container.querySelector('#filter-search').value = '';
      container.querySelector('#filter-type').value = 'all';
      container.querySelector('#filter-category').value = 'all';
      container.querySelector('#filter-member').value = 'all';
      container.querySelector('#filter-sort').value = 'date-desc';
      this._refreshList(container);
    });

    // Filter controls
    const searchInput = container.querySelector('#filter-search');
    const typeSelect = container.querySelector('#filter-type');
    const categorySelect = container.querySelector('#filter-category');
    const memberSelect = container.querySelector('#filter-member');
    const sortSelect = container.querySelector('#filter-sort');

    const debouncedSearch = fmt.debounce(() => {
      this.filters.search = searchInput.value;
      this._refreshList(container);
    }, 300);

    searchInput.addEventListener('input', debouncedSearch);
    typeSelect.addEventListener('change', () => {
      this.filters.type = typeSelect.value;
      this._refreshList(container);
    });
    categorySelect.addEventListener('change', () => {
      this.filters.category = categorySelect.value;
      this._refreshList(container);
    });
    memberSelect.addEventListener('change', () => {
      this.filters.member = memberSelect.value;
      this._refreshList(container);
    });
    sortSelect.addEventListener('change', () => {
      this.filters.sort = sortSelect.value;
      this._refreshList(container);
    });

    // Pagination
    container.querySelector('[data-action="prev-page"]')?.addEventListener('click', () => {
      if (this.currentPage > 1) {
        this.currentPage--;
        this._renderTransactionList();
      }
    });
    container.querySelector('[data-action="next-page"]')?.addEventListener('click', () => {
      const totalPages = Math.ceil(this.filteredTransactions.length / this.pageSize);
      if (this.currentPage < totalPages) {
        this.currentPage++;
        this._renderTransactionList();
      }
    });

    // Re-initialize Lucide icons
    if (window.lucide) {
      window.lucide.createIcons({ nodes: [container] });
    }
  }

  /**
   * Render transaction list
   * @private
   */
  _renderTransactionList() {
    const listEl = document.getElementById('transactions-list');
    const emptyState = document.getElementById('empty-state');
    const pagination = document.getElementById('pagination');
    const paginationInfo = document.getElementById('pagination-info');
    const prevBtn = document.querySelector('[data-action="prev-page"]');
    const nextBtn = document.querySelector('[data-action="next-page"]');

    if (!listEl) return;

    const total = this.filteredTransactions.length;
    const totalPages = Math.ceil(total / this.pageSize);
    const start = (this.currentPage - 1) * this.pageSize;
    const end = Math.min(start + this.pageSize, total);
    const pageTransactions = this.filteredTransactions.slice(start, end);

    if (total === 0) {
      listEl.innerHTML = '';
      emptyState.hidden = false;
      pagination.style.display = 'none';
      const hasTransactions = this.transactions.length > 0;
      emptyState.querySelector('#empty-state-icon').dataset.lucide = hasTransactions ? 'search-x' : 'receipt-text';
      emptyState.querySelector('#empty-state-title').textContent = hasTransactions
        ? 'No matching transactions'
        : 'No transactions yet';
      emptyState.querySelector('#empty-state-message').textContent = hasTransactions
        ? 'Try changing your search or filters.'
        : 'Add your first transaction to start tracking your budget.';
      emptyState.querySelector('#empty-state-actions').innerHTML = hasTransactions
        ? '<button type="button" class="btn btn-secondary" data-action="clear-filters">Clear filters</button>'
        : (Data.mode !== 'account' || this.app.currentRole !== 'Viewer'
          ? '<button type="button" class="btn btn-primary" data-action="add-transaction"><i data-lucide="plus" class="w-4 h-4"></i>Add Transaction</button>'
          : '');
      emptyState.querySelector('[data-action="clear-filters"]')?.addEventListener('click', () => {
        this.filters = { type: 'all', category: 'all', member: 'all', search: '', sort: 'date-desc' };
        document.querySelector('#filter-search').value = '';
        document.querySelector('#filter-type').value = 'all';
        document.querySelector('#filter-category').value = 'all';
        document.querySelector('#filter-member').value = 'all';
        document.querySelector('#filter-sort').value = 'date-desc';
        this._refreshList(this.app.elements.viewContainer);
      });
      emptyState.querySelector('[data-action="add-transaction"]')?.addEventListener('click', () => this.openAddModal());
      if (window.lucide) window.lucide.createIcons({ nodes: [emptyState] });
      return;
    }

    emptyState.hidden = true;
    pagination.style.display = 'flex';

    paginationInfo.textContent = `Showing ${start + 1}-${end} of ${total}`;
    prevBtn.disabled = this.currentPage === 1;
    nextBtn.disabled = this.currentPage === totalPages;

    listEl.innerHTML = pageTransactions.map(t => this._renderTransactionRow(t)).join('');

    // Bind row events
    listEl.querySelectorAll('[data-action="edit"]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = e.currentTarget.closest('[data-transaction-id]')?.dataset.transactionId;
        if (id) this.openEditModal(id);
      });
    });
    listEl.querySelectorAll('[data-action="delete"]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = e.currentTarget.closest('[data-transaction-id]')?.dataset.transactionId;
        if (id) this.deleteTransaction(id);
      });
    });

    // Re-initialize Lucide icons for new rows
    if (window.lucide) {
      window.lucide.createIcons({ nodes: [listEl] });
    }
  }

  /**
   * Render single transaction row
   * @private
   */
  _renderTransactionRow(t) {
    const category = Data.getCategory(t.categoryId);
    const member = Data.getMember(t.memberId);
    const isIncome = t.amount > 0;
    const typeClass = isIncome ? 'income' : 'expense';
    const typeLabel = isIncome ? 'Income' : 'Expense';
    const badgeClass = isIncome ? 'badge-income' : 'badge-expense';
    const canEdit = Data.mode !== 'account' ||
      this.app.currentRole === 'Owner' ||
      (this.app.currentRole === 'Member' && t.createdByProfileId === this.app.currentProfile?.id);

    return `
      <article class="transaction-row" data-transaction-id="${t.id}" role="row">
        <time class="transaction-date" datetime="${t.date}">${fmt.date(t.date, { month: 'short', day: 'numeric' })}</time>
        <div class="transaction-category">
          ${category ? `
            <i data-lucide="${escapeHTML(category.icon)}" class="w-5 h-5" style="color: ${escapeHTML(category.color)};"></i>
            <span>${escapeHTML(category.name)}</span>
          ` : '<span>Unknown</span>'}
        </div>
        <span class="transaction-member" style="background: ${escapeHTML(member?.color)}20; color: ${escapeHTML(member?.color)};">${escapeHTML(member?.name || 'Unknown')}</span>
        <span class="transaction-amount ${typeClass}">${isIncome ? '+' : ''}${this.app.formatCurrency(t.amount)}</span>
        <div class="transaction-actions">
          <span class="badge ${badgeClass}">${typeLabel}</span>
          ${t.repeatMonthly ? '<span class="badge">Monthly</span>' : ''}
          ${canEdit ? `<button class="btn btn-ghost btn-icon btn-sm" data-action="edit" aria-label="Edit transaction" title="Edit">
            <i data-lucide="edit-2" class="w-4 h-4"></i>
          </button>
          <button class="btn btn-ghost btn-icon btn-sm text-red-500 hover:bg-red-50" data-action="delete" aria-label="Delete transaction" title="Delete">
            <i data-lucide="trash-2" class="w-4 h-4"></i>
          </button>` : ''}
        </div>
      </article>
    `;
  }

  /**
   * Refresh transaction list
   * @private
   */
  _refreshList(container) {
    this._applyFilters();
    this._renderTransactionList();
  }

  /**
   * Open add transaction modal
   */
  openAddModal(type = 'expense') {
    this._openTransactionModal(null, type);
  }

  /**
   * Open edit transaction modal
   * @param {string} id - Transaction ID
   */
  openEditModal(id) {
    this._openTransactionModal(id);
  }

  /**
   * Open transaction modal (add or edit)
   * @private
   */
  _openTransactionModal(editId, initialType = 'expense') {
    if (Data.mode === 'account' && this.app.currentRole === 'Viewer') {
      Toast.error('Viewers cannot change transactions.');
      return;
    }
    const isEdit = !!editId;
    const transaction = editId ? Data.getTransaction(editId) : null;
    const categories = Data.getCategories();
    const members = Data.getMembers();
    const expenseCategories = categories.filter(c => c.type === 'expense');
    const incomeCategories = categories.filter(c => c.type === 'income');
    const settings = this.app.getSettings();

    const today = dateUtils.today(settings.timezone || 'Asia/Manila');
    const defaultDate = transaction?.date || today;
    const defaultMember = transaction?.memberId ||
      members.find(m => m.profileId === this.app.currentProfile?.id)?.id ||
      members.find(m => m.isPrimary)?.id || members[0]?.id;
    const selectableMembers = Data.mode === 'account' && this.app.currentRole === 'Member'
      ? members.filter(member => member.profileId === this.app.currentProfile?.id)
      : members;
    const defaultType = transaction ? (transaction.amount > 0 ? 'income' : 'expense') : initialType;
    const defaultCategory = transaction?.categoryId ||
      categories.find(category => category.type === defaultType)?.id;
    const defaultAmount = transaction?.amount !== undefined ? Math.abs(transaction.amount) : '';
    const defaultNote = transaction?.note || '';

    const html = `
      <form id="transaction-form" novalidate>
        <div class="modal-header">
          <h2 id="modal-title" class="modal-title">${isEdit ? 'Edit Transaction' : 'Add Transaction'}</h2>
          <button class="modal-close" aria-label="Close" data-modal-close>
            <i data-lucide="x" class="w-5 h-5"></i>
          </button>
        </div>
        ${transaction?.repeatMonthly ? '<p class="px-6 pt-3 text-sm text-slate-500">This repeats monthly. Changes apply to the recurring series.</p>' : ''}
        <div class="modal-body space-y-4">
          <!-- Type Selector -->
          <fieldset>
            <legend class="form-label">Type</legend>
            <div class="flex gap-4" role="radiogroup" aria-label="Transaction type">
              <label class="flex items-center gap-2 cursor-pointer">
                <input type="radio" name="type" value="expense" ${defaultType === 'expense' ? 'checked' : ''} required>
                <span class="flex items-center gap-2 px-4 py-2 border rounded-lg ${defaultType === 'expense' ? 'border-red-500 bg-red-50' : 'border-slate-200 hover:border-slate-300'}">
                  <i data-lucide="minus-circle" class="w-4 h-4 text-red-500"></i>
                  Expense
                </span>
              </label>
              <label class="flex items-center gap-2 cursor-pointer">
                <input type="radio" name="type" value="income" ${defaultType === 'income' ? 'checked' : ''} required>
                <span class="flex items-center gap-2 px-4 py-2 border rounded-lg ${defaultType === 'income' ? 'border-green-500 bg-green-50' : 'border-slate-200 hover:border-slate-300'}">
                  <i data-lucide="plus-circle" class="w-4 h-4 text-green-500"></i>
                  Income
                </span>
              </label>
            </div>
          </fieldset>

          <!-- Amount -->
          <div>
            <label for="trans-amount" class="form-label">Amount</label>
            <div class="relative">
              <span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">${settings.currency === 'PHP' ? '₱' : settings.currency === 'USD' ? '$' : settings.currency}</span>
              <input type="number" id="trans-amount" name="amount" class="form-input pl-7" step="0.01" min="0.01" value="${defaultAmount}" required aria-label="Transaction amount" placeholder="0.00">
            </div>
          </div>

          <!-- Date -->
          <div>
            <label for="trans-date" class="form-label">Date</label>
            <input type="date" id="trans-date" name="date" class="form-input" value="${defaultDate}" required max="${today}" aria-label="Transaction date">
          </div>

          <!-- Category -->
          <div>
            <label for="trans-category" class="form-label">Category</label>
            <select id="trans-category" name="categoryId" class="form-input" required aria-label="Transaction category">
              <optgroup label="Expenses">
                ${expenseCategories.map(c => `<option value="${escapeHTML(c.id)}" ${defaultCategory === c.id ? 'selected' : ''} data-color="${escapeHTML(c.color)}" data-icon="${escapeHTML(c.icon)}">${escapeHTML(c.name)}</option>`).join('')}
              </optgroup>
              <optgroup label="Income">
                ${incomeCategories.map(c => `<option value="${escapeHTML(c.id)}" ${defaultCategory === c.id ? 'selected' : ''} data-color="${escapeHTML(c.color)}" data-icon="${escapeHTML(c.icon)}">${escapeHTML(c.name)}</option>`).join('')}
              </optgroup>
            </select>
          </div>

          <!-- Member -->
          <div>
            <label for="trans-member" class="form-label">Family Member</label>
            <select id="trans-member" name="memberId" class="form-input" required aria-label="Family member">
              ${selectableMembers.map(m => `<option value="${escapeHTML(m.id)}" ${defaultMember === m.id ? 'selected' : ''} style="color: ${escapeHTML(m.color)};">${escapeHTML(m.name)}${m.isPrimary ? ' (You)' : ''}</option>`).join('')}
            </select>
          </div>

          <!-- Note -->
          <div>
            <label for="trans-note" class="form-label">Note (optional)</label>
            <textarea id="trans-note" name="note" class="form-textarea" rows="3" placeholder="Add a note...">${escapeHTML(defaultNote)}</textarea>
          </div>
          <div>
            <label for="trans-source" class="form-label">Source (optional)</label>
            <input id="trans-source" name="source" class="form-input" maxlength="80" value="${escapeHTML(transaction?.source || '')}" placeholder="e.g. Employer, store, or payment app">
          </div>
          <div>
            <label for="trans-visibility" class="form-label">Visibility</label>
            <select id="trans-visibility" name="visibility" class="form-select">
              <option value="shared" ${transaction?.visibility !== 'private' ? 'selected' : ''}>Shared with household</option>
              <option value="private" ${transaction?.visibility === 'private' ? 'selected' : ''}>Private to this profile</option>
            </select>
          </div>
          <label class="flex items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" name="repeatMonthly" value="true" ${transaction?.repeatMonthly ? 'checked' : ''}>
            Repeat monthly
          </label>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" data-modal-cancel>Cancel</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Save Changes' : 'Add Transaction'}</button>
        </div>
      </form>
    `;

    const modal = Modal.open(html, { size: 'md' });

    // Initialize Lucide icons
    if (window.lucide) window.lucide.createIcons({ nodes: [modal] });

    // Type radio handling
    const typeRadios = modal.querySelectorAll('input[name="type"]');
    const categorySelect = modal.querySelector('#trans-category');

    const updateCategoryOptions = (selectedType) => {
      const options = categorySelect.querySelectorAll('option');
      options.forEach(option => {
        const optgroup = option.closest('optgroup');
        if (optgroup) {
          option.hidden = optgroup.label.toLowerCase() !== (selectedType === 'income' ? 'income' : 'expenses');
        }
      });

      const selectedOption = categorySelect.selectedOptions[0];
      if (!selectedOption || selectedOption.hidden) {
        const firstVisible = categorySelect.querySelector('option:not([hidden])');
        if (firstVisible) categorySelect.value = firstVisible.value;
      }
    };

    typeRadios.forEach(radio => {
      radio.addEventListener('change', () => {
        updateCategoryOptions(radio.value);
      });
    });
    updateCategoryOptions(defaultType);

    // Form submission
    const form = modal.querySelector('#transaction-form');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      this._saveTransaction(form, editId);
    });

    // Cancel/close handlers
    modal.querySelector('[data-modal-cancel]')?.addEventListener('click', () => Modal.close());
    modal.querySelector('[data-modal-close]')?.addEventListener('click', () => Modal.close());

    // Focus amount field
    setTimeout(() => modal.querySelector('#trans-amount')?.focus(), 100);
  }

  /**
   * Save transaction from modal form
   * @private
   */
  async _saveTransaction(form, editId) {
    const formData = new FormData(form);
    const type = formData.get('type');
    const amount = parseFloat(formData.get('amount'));
    const finalAmount = type === 'income' ? amount : -amount;

    const transactionData = {
      memberId: formData.get('memberId'),
      categoryId: formData.get('categoryId'),
      amount: finalAmount,
      date: formData.get('date'),
      source: formData.get('source') || '',
      note: formData.get('note') || '',
      repeatMonthly: formData.get('repeatMonthly') === 'true',
      visibility: formData.get('visibility') || 'shared'
    };

    const submit = form.querySelector('[type="submit"]');
    submit.disabled = true;
    try {
      if (editId) {
        await Data.updateTransaction(editId, transactionData);
        Toast.success('Transaction updated');
      } else {
        await Data.addTransaction(transactionData);
        Toast.success('Transaction added');
      }
      Modal.close();
      this.refresh();
    } catch (e) {
      Toast.error(e.message || 'Failed to save transaction');
      submit.disabled = false;
    }
  }

  /**
   * Delete transaction
   * @param {string} id - Transaction ID
   */
  async deleteTransaction(id) {
    const transaction = Data.getTransaction(id);
    const confirmed = await Modal.confirm(
      transaction?.repeatMonthly
        ? 'This will delete the original transaction and all of its monthly repetitions. This cannot be undone.'
        : 'Are you sure you want to delete this transaction? This cannot be undone.',
      {
        title: 'Delete Transaction',
        confirmText: 'Delete',
        cancelText: 'Cancel',
        type: 'danger'
      }
    );

    if (confirmed) {
      try {
        await Data.deleteTransaction(id);
        Toast.success('Transaction deleted');
        this.refresh();
      } catch (error) {
        Toast.error(error.message || 'Failed to delete transaction');
      }
    }
  }

  /**
   * Refresh view
   */
  refresh() {
    if (this.app.currentViewName === 'transactions') {
      this.render(this.app.elements.viewContainer, this.app.currentMonthKey, this.app.currentMemberFilter);
    }
  }

  /**
   * Clean up
   */
  destroy() {
    // Nothing to clean up
  }
}