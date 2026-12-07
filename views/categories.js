/**
 * Categories View - Manage income/expense categories
 */

import { fmt, dom, escapeHTML } from '../utils.js';
import { Modal } from '../components/modal.js';
import { Toast } from '../components/toast.js';
import { Data } from '../data.js';

export class CategoriesView {
  constructor(app) {
    this.app = app;
    this.editingId = null;
  }

  /**
   * Render categories view
   * @param {HTMLElement} container - Container element
   * @param {string} monthKey - Current month key
   * @param {string|null} memberFilter - Member filter
   */
  render(container, monthKey, memberFilter) {
    const categories = Data.getCategories();
    const settings = this.app.getSettings();
    const catTotals = Data.getCategoryTotals(monthKey, settings.monthStart);

    container.innerHTML = this._getHTML(categories, catTotals);
    this._bindEvents(container);
  }

  /**
   * Generate categories HTML
   * @private
   */
  _getHTML(categories, catTotals) {
    const expenseCategories = categories.filter(c => c.type === 'expense');
    const incomeCategories = categories.filter(c => c.type === 'income');
    const hasData = categories.length > 0 || expenseCategories.length > 0 || incomeCategories.length > 0;
    const canManage = Data.mode !== 'account' || this.app.currentRole === 'Owner';

    return `
      <div class="space-y-6" data-view="categories">
        <!-- Empty State - Show when no data at all -->
        ${!hasData ? `
          <div class="empty-state h-full flex items-center justify-center p-12" data-empty-state="categories">
            <div class="text-center space-y-6">
              <div class="w-24 h-24 mx-auto rounded-full bg-primary/10 flex items-center justify-center">
                <i data-lucide="tag" class="w-12 h-12 text-primary"></i>
              </div>
              <div class="space-y-2">
                <h2 class="text-2xl font-bold text-slate-900 dark:text-slate-100">No Categories Yet</h2>
                <p class="text-slate-500 dark:text-slate-400 max-w-md mx-auto">No income or expense categories. Create your first category to start tracking your spending.</p>
              </div>
              <div class="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
                ${canManage ? `<button class="btn btn-primary btn-lg" data-action="add-expense-category" data-tour="add-category" title="Click to add your first expense category (shortcut: C)">
                  <i data-lucide="plus" class="w-5 h-5"></i>
                  <span>Add Expense Category</span>
                </button>
                <button class="btn btn-secondary btn-lg" data-action="add-income-category" data-tour="add-category" title="Click to add your first income category">
                  <i data-lucide="plus" class="w-5 h-5"></i>
                  <span>Add Income Category</span>
                </button>` : ''}
              </div>
              <div class="text-xs text-slate-400 space-y-1 pt-4 border-t border-slate-200 w-full max-w-md">
                <p><kbd class="px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 rounded text-slate-600 dark:text-slate-300">C</kbd> Add Category &nbsp; <kbd class="px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 rounded text-slate-600 dark:text-slate-300">T</kbd> Add Transaction</p>
                <p><kbd class="px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 rounded text-slate-600 dark:text-slate-300">?</kbd> Press for guided tour</p>
              </div>
            </div>
          </div>
        ` : ''}

        <!-- Header -->
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 class="text-2xl font-black text-slate-900 dark:text-slate-100">Categories</h1>
            <p class="text-slate-500 dark:text-slate-400 mt-1">Manage your income and expense categories</p>
          </div>
          ${canManage ? `<div class="flex gap-3">
            <button class="btn btn-primary" data-action="add-expense-category" data-tour="add-category" title="Add your first expense category (shortcut: C)">
              <i data-lucide="plus" class="w-4 h-4"></i>
              Add Expense Category
            </button>
            <button class="btn btn-secondary" data-action="add-income-category" data-tour="add-category" title="Add your first income category">
              <i data-lucide="plus" class="w-4 h-4"></i>
              Add Income Category
            </button>
          </div>` : ''}
        </div>

        <!-- Expense Categories -->
        <section class="card" aria-labelledby="expense-cats-title">
          <div class="p-6 border-b border-slate-200 flex items-center justify-between">
            <h2 id="expense-cats-title" class="text-lg font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <i data-lucide="minus-circle" class="w-5 h-5 text-red-500"></i>
              Expense Categories
            </h2>
            <span class="badge badge-expense">${expenseCategories.length} categories</span>
          </div>
          <div class="divide-y divide-slate-200" id="expense-categories">
            ${expenseCategories.map(cat => this._renderCategoryRow(cat, catTotals)).join('')}
          </div>
          ${expenseCategories.length === 0 ? `
            <div class="p-8 text-center empty-state">
              <i data-lucide="plus" class="w-12 h-12 mx-auto mb-4 text-slate-400"></i>
              <p class="text-slate-500 text-center">Add your first expense category</p>
              ${canManage ? '<button class="btn btn-primary mt-3" data-action="add-expense-category">Add First Category</button>' : ''}
            </div>
          ` : ''}
        </section>

        <!-- Income Categories -->
        <section class="card" aria-labelledby="income-cats-title">
          <div class="p-6 border-b border-slate-200 flex items-center justify-between">
            <h2 id="income-cats-title" class="text-lg font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <i data-lucide="plus-circle" class="w-5 h-5 text-green-500"></i>
              Income Categories
            </h2>
            <span class="badge badge-income">${incomeCategories.length} categories</span>
          </div>
          <div class="divide-y divide-slate-200" id="income-categories">
            ${incomeCategories.map(cat => this._renderCategoryRow(cat, catTotals)).join('')}
          </div>
                    ${incomeCategories.length === 0 ? `
            <div class="p-8 text-center empty-state">
              <i data-lucide="plus" class="w-12 h-12 mx-auto mb-4 text-slate-400"></i>
              <p class="text-slate-500 text-center">Add your first income category</p>
              ${canManage ? '<button class="btn btn-primary mt-3" data-action="add-income-category">Add First Category</button>' : ''}
            </div>
          ` : ''}
        </section>

        <!-- Reorder Notice -->
        ${canManage ? `<div class="card bg-amber-50 border-amber-200">
          <div class="p-6">
            <div class="flex items-start gap-3">
              <i data-lucide="info" class="w-5 h-5 text-amber-600 mt-0.5 flex-shrink-0"></i>
              <div>
                <p class="font-medium text-amber-900">Drag to Reorder</p>
                <p class="text-sm text-amber-700 mt-1">Categories appear in this order throughout the app. Drag the handle to reorder.</p>
              </div>` : ''}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * Render a single category row
   * @private
   */
  _renderCategoryRow(cat, catTotals) {
    const spent = catTotals[cat.id]?.expense || 0;
    const earned = catTotals[cat.id]?.income || 0;
    const isExpense = cat.type === 'expense';
    const amount = isExpense ? spent : earned;
    const hasBudget = cat.budget !== null && cat.budget !== undefined;
    const percent = hasBudget ? fmt.percent(amount, cat.budget) : 0;
    const statusClass = hasBudget && percent >= 100 ? 'red' : hasBudget && percent >= 80 ? 'amber' : 'green';
    const canManage = Data.mode !== 'account' || this.app.currentRole === 'Owner';

    return `
      <div class="category-row p-4 flex items-center gap-4 hover:bg-slate-50 transition-colors" data-category-id="${escapeHTML(cat.id)}" ${canManage ? 'draggable="true"' : ''}>
        ${canManage ? `<button class="drag-handle btn btn-ghost btn-icon p-1 text-slate-400 hover:text-slate-600" aria-label="Drag to reorder" title="Drag to reorder">
          <i data-lucide="grip-vertical" class="w-5 h-5"></i>
        </button>` : ''}
        <div class="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0" style="background: ${escapeHTML(cat.color)}20;">
          <i data-lucide="${escapeHTML(cat.icon)}" class="w-5 h-5" style="color: ${escapeHTML(cat.color)};"></i>
        </div>
        <div class="flex-1 min-w-0">
          <p class="font-medium text-slate-900 dark:text-slate-100 truncate">${escapeHTML(cat.name)}</p>
          <div class="flex items-center gap-3 text-sm text-slate-500 mt-0.5">
            ${hasBudget ? `
              <span>Budget: ${this.app.formatCurrency(cat.budget)}</span>
              <div class="progress-bar flex-1 max-w-xs" style="height: 4px;" role="progressbar" aria-valuenow="${Math.min(100, percent)}" aria-valuemin="0" aria-valuemax="100">
                <div class="progress-fill ${statusClass}" style="width: ${Math.min(100, percent)}%"></div>
              </div>
              <span class="text-xs ${percent >= 100 ? 'text-red-600' : percent >= 80 ? 'text-amber-600' : 'text-green-600'}">${percent}%</span>
            ` : `
              <span class="text-slate-400">No budget set</span>
            `}
            <span>${isExpense ? 'Spent' : 'Earned'}: ${this.app.formatCurrency(amount)}</span>
          </div>
        </div>
        ${canManage ? `<div class="flex items-center gap-2">
          <button class="btn btn-ghost btn-icon btn-sm" data-action="edit-category" data-category-id="${escapeHTML(cat.id)}" aria-label="Edit ${escapeHTML(cat.name)}">
            <i data-lucide="edit-2" class="w-4 h-4"></i>
          </button>
          <button class="btn btn-ghost btn-icon btn-sm text-red-500 hover:bg-red-50" data-action="delete-category" data-category-id="${escapeHTML(cat.id)}" aria-label="Delete ${escapeHTML(cat.name)}">
            <i data-lucide="trash-2" class="w-4 h-4"></i>
          </button>
        </div>` : ''}
      </div>
    `;
  }

  /**
   * Bind event listeners
   * @private
   */
  _bindEvents(container) {
    // Add category buttons
    container.querySelector('[data-action="add-expense-category"]')?.addEventListener('click', () => this.openAddModal('expense'));
    container.querySelector('[data-action="add-income-category"]')?.addEventListener('click', () => this.openAddModal('income'));

    // Edit buttons
    container.querySelectorAll('[data-action="edit-category"]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = e.currentTarget.dataset.categoryId;
        this.openEditModal(id);
      });
    });

    // Delete buttons
    container.querySelectorAll('[data-action="delete-category"]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = e.currentTarget.dataset.categoryId;
        this.deleteCategory(id);
      });
    });

    // Drag and drop reordering
    if (Data.mode !== 'account' || this.app.currentRole === 'Owner') {
      this._setupDragAndDrop(container);
    }

    // Re-initialize Lucide icons
    if (window.lucide) {
      window.lucide.createIcons({ nodes: [container] });
    }
  }

  /**
   * Set up drag and drop for reordering
   * @private
   */
  _setupDragAndDrop(container) {
    const rows = container.querySelectorAll('.category-row');
    let draggedItem = null;

    rows.forEach(row => {
      row.addEventListener('dragstart', (e) => {
        draggedItem = row;
        row.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', row.dataset.categoryId);
      });

      row.addEventListener('dragend', () => {
        row.classList.remove('dragging');
        draggedItem = null;
        rows.forEach(r => r.classList.remove('drag-over'));
      });

      row.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        if (row !== draggedItem) {
          row.classList.add('drag-over');
        }
      });

      row.addEventListener('dragleave', () => {
        row.classList.remove('drag-over');
      });

      row.addEventListener('drop', (e) => {
        e.preventDefault();
        row.classList.remove('drag-over');

        if (draggedItem && draggedItem !== row) {
          const draggedId = draggedItem.dataset.categoryId;
          const targetId = row.dataset.categoryId;
          this._reorderCategories(draggedId, targetId);
        }
      });
    });
  }

  /**
   * Reorder categories
   * @private
   */
  async _reorderCategories(draggedId, targetId) {
    const categories = Data.getCategories();
    const draggedIndex = categories.findIndex(c => c.id === draggedId);
    const targetIndex = categories.findIndex(c => c.id === targetId);

    if (draggedIndex === -1 || targetIndex === -1) return;

    // Remove dragged item
    const [dragged] = categories.splice(draggedIndex, 1);
    // Insert at target position
    categories.splice(targetIndex, 0, dragged);

    // Update order
    const categoryIds = categories.map(c => c.id);
    try {
      await Data.reorderCategories(categoryIds);
      Toast.success('Categories reordered');
      this.refresh();
    } catch (error) {
      Toast.error(error.message || 'Could not reorder categories.');
      this.refresh();
    }
  }

  /**
   * Open add category modal
   * @param {string} type - 'expense' or 'income'
   */
  openAddModal(type) {
    if (Data.mode === 'account' && this.app.currentRole !== 'Owner') {
      Toast.error('Only the household owner can manage categories.');
      return;
    }
    this._openCategoryModal(type, null);
  }

  /**
   * Open edit category modal
   * @param {string} id - Category ID
   */
  openEditModal(id) {
    if (Data.mode === 'account' && this.app.currentRole !== 'Owner') {
      Toast.error('Only the household owner can manage categories.');
      return;
    }
    const category = Data.getCategory(id);
    if (category) {
      this._openCategoryModal(category.type, id);
    }
  }

  /**
   * Open category modal (add or edit)
   * @private
   */
  _openCategoryModal(type, editId) {
    const isEdit = !!editId;
    const category = editId ? Data.getCategory(editId) : null;
    const existingCategories = Data.getCategoriesByType(type);
    const nextOrder = existingCategories.length + 1;

    // Available icons (Lucide names)
    const icons = [
      'home', 'utensils', 'car', 'zap', 'film', 'shopping-bag', 'heart-pulse',
      'graduation-cap', 'sparkles', 'gift', 'briefcase', 'laptop', 'trending-up',
      'plus-circle', 'shopping-cart', 'coffee', 'dumbbell', 'gamepad-2', 'music',
      'plane', 'bus', 'train', 'bike', 'piggy-bank', 'wallet', 'credit-card',
      'receipt', 'invoice', 'calculator', 'pie-chart', 'bar-chart-2', 'trending-up',
      'landmark', 'building', 'warehouse', 'factory', 'store', 'restaurant', 'cafe'
    ];

    // Available colors
    const colors = [
      '#0EA5E9', '#22C55E', '#F97316', '#A855F7', '#EC4899', '#F43F5E',
      '#06B6D4', '#8B5CF6', '#EAB308', '#F59E0B', '#EF4444', '#14B8A6',
      '#6366F1', '#84CC16', '#F97316', '#0EA5E9', '#22C55E', '#A855F7'
    ];

    const defaultName = category?.name || '';
    const defaultIcon = category?.icon || (type === 'expense' ? 'tag' : 'plus-circle');
    const defaultColor = category?.color || colors[0];
    const defaultBudget = category?.budget !== undefined ? category.budget : (type === 'expense' ? 100 : null);
    const defaultOrder = category?.order || nextOrder;

    const html = `
      <form id="category-form" novalidate>
        <div class="modal-header">
          <h2 id="modal-title" class="modal-title">${isEdit ? 'Edit' : 'Add'} ${type.charAt(0).toUpperCase() + type.slice(1)} Category</h2>
          <button class="modal-close" aria-label="Close" data-modal-close>
            <i data-lucide="x" class="w-5 h-5"></i>
          </button>
        </div>
        <div class="modal-body space-y-4 max-h-[70vh] overflow-y-auto">
          <div>
            <label for="cat-name" class="form-label">Name</label>
            <input type="text" id="cat-name" name="name" class="form-input" value="${escapeHTML(defaultName)}" required placeholder="e.g., ${type === 'expense' ? 'Groceries' : 'Freelance'}" maxlength="30" aria-label="Category name">
          </div>

          <div>
            <label class="form-label">Icon</label>
            <div class="icon-picker" id="icon-picker" role="listbox" aria-label="Select icon">
              ${icons.map(icon => `
                <button type="button" class="icon-option ${defaultIcon === icon ? 'selected' : ''}" data-icon="${escapeHTML(icon)}" role="option" aria-selected="${defaultIcon === icon}" aria-label="${escapeHTML(icon)}">
                  <i data-lucide="${icon}" class="w-5 h-5"></i>
                </button>
              `).join('')}
            </div>
            <input type="hidden" name="icon" id="cat-icon" value="${escapeHTML(defaultIcon)}">
          </div>

          <div>
            <label class="form-label">Color</label>
            <div class="color-picker" id="color-picker" role="listbox" aria-label="Select color">
              ${colors.map(color => `
                <button type="button" class="color-option ${defaultColor === color ? 'selected' : ''}" data-color="${color}" role="option" aria-selected="${defaultColor === color}" aria-label="${color}" style="background: ${color};"></button>
              `).join('')}
            </div>
            <input type="hidden" name="color" id="cat-color" value="${escapeHTML(defaultColor)}">
          </div>

          ${type === 'expense' ? `
            <div>
              <label for="cat-budget" class="form-label">Monthly Budget (optional)</label>
              <div class="relative">
                <span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">$</span>
                <input type="number" id="cat-budget" name="budget" class="form-input pl-7" step="1" min="0" value="${defaultBudget || ''}" placeholder="0" aria-label="Monthly budget">
              </div>
              <p class="text-xs text-slate-500 mt-1">Leave empty for no budget limit</p>
            </div>
          ` : ''}

          <div>
            <label for="cat-order" class="form-label">Display Order</label>
            <input type="number" id="cat-order" name="order" class="form-input" value="${defaultOrder}" min="1" max="${nextOrder + 5}" aria-label="Display order">
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" data-modal-cancel>Cancel</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Save Changes' : 'Add Category'}</button>
        </div>
      </form>
    `;

    const modal = Modal.open(html, { size: 'lg' });
    if (window.lucide) window.lucide.createIcons({ nodes: [modal] });

    // Icon picker
    modal.querySelectorAll('.icon-option').forEach(btn => {
      btn.addEventListener('click', () => {
        modal.querySelectorAll('.icon-option').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        modal.querySelector('#cat-icon').value = btn.dataset.icon;
      });
    });

    // Color picker
    modal.querySelectorAll('.color-option').forEach(btn => {
      btn.addEventListener('click', () => {
        modal.querySelectorAll('.color-option').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        modal.querySelector('#cat-color').value = btn.dataset.color;
      });
    });

    // Form submission
    const form = modal.querySelector('#category-form');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      this._saveCategory(form, type, editId);
    });

    modal.querySelector('[data-modal-cancel]')?.addEventListener('click', () => Modal.close());
    modal.querySelector('[data-modal-close]')?.addEventListener('click', () => Modal.close());

    setTimeout(() => modal.querySelector('#cat-name')?.focus(), 100);
  }

  /**
   * Save category from modal form
   * @private
   */
  async _saveCategory(form, type, editId) {
    const formData = new FormData(form);
    const categoryData = {
      name: formData.get('name').trim(),
      type,
      icon: formData.get('icon'),
      color: formData.get('color'),
      budget: type === 'expense' ? (formData.get('budget') ? parseFloat(formData.get('budget')) : null) : null,
      order: parseInt(formData.get('order'))
    };

    if (!categoryData.name) {
      Toast.error('Please enter a category name');
      return;
    }

    const submit = form.querySelector('[type="submit"]');
    submit.disabled = true;
    try {
      if (editId) {
        await Data.updateCategory(editId, categoryData);
        Toast.success('Category updated');
      } else {
        await Data.addCategory(categoryData);
        Toast.success('Category added');
      }
      Modal.close();
      this.refresh();
    } catch (e) {
      Toast.error(e.message || 'Failed to save category');
      submit.disabled = false;
    }
  }

  /**
   * Delete category
   * @param {string} id - Category ID
   */
  async deleteCategory(id) {
    const category = Data.getCategory(id);
    if (!category) return;

    // Check for transactions
    const transactions = Data.getTransactionsByCategory(id);
    if (transactions.length > 0) {
      const confirmed = await Modal.confirm(
        `"${category.name}" has ${transactions.length} transaction${transactions.length > 1 ? 's' : ''}. Deleting will also remove all associated transactions. This cannot be undone.`,
        {
          title: 'Delete Category & Transactions',
          confirmText: 'Delete All',
          cancelText: 'Cancel',
          type: 'danger'
        }
      );

      if (!confirmed) return;

      // Delete transactions first
      try {
        for (const transaction of transactions) {
          await Data.deleteTransaction(transaction.id);
        }
      } catch (error) {
        Toast.error(error.message || 'Could not delete the category transactions.');
        return;
      }
    } else {
      const confirmed = await Modal.confirm(
        `Delete "${category.name}"? This cannot be undone.`,
        {
          title: 'Delete Category',
          confirmText: 'Delete',
          cancelText: 'Cancel',
          type: 'danger'
        }
      );

      if (!confirmed) return;
    }

    try {
      await Data.deleteCategory(id);
      Toast.success('Category deleted');
      this.refresh();
    } catch (e) {
      console.error('Delete failed:', e);
      Toast.error('Failed to delete category');
    }
  }

  /**
   * Refresh view
   */
  refresh() {
    if (this.app.currentViewName === 'categories') {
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