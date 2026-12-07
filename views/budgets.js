/**
 * Budgets View - Set and track category budgets
 */

import { fmt, dom, escapeHTML } from '../utils.js';
import { Modal } from '../components/modal.js';
import { Toast } from '../components/toast.js';
import { Charts } from '../components/charts.js';
import { Data } from '../data.js';

export class BudgetsView {
  constructor(app) {
    this.app = app;
    this.charts = {};
  }

  /**
   * Render budgets view
   * @param {HTMLElement} container - Container element
   * @param {string} monthKey - Current month key
   * @param {string|null} memberFilter - Member filter
   */
  render(container, monthKey, memberFilter) {
    this.monthKey = monthKey;
    const settings = this.app.getSettings();
    const privateBudgets = Data.getBudgets().filter(budget =>
      budget.visibility === 'private' &&
      budget.createdByProfileId === this.app.currentProfile?.id
    );
    const expenseCategories = Data.getCategoriesByType('expense').map(category => {
      const personalBudget = privateBudgets.find(budget => budget.categoryId === category.id);
      return personalBudget
        ? { ...category, budget: personalBudget.amount, budgetVisibility: 'private' }
        : { ...category, budgetVisibility: 'shared' };
    });
    const catTotals = Data.getCategoryTotals(monthKey, settings.monthStart);

    container.innerHTML = this._getHTML(expenseCategories, catTotals);
    this._bindEvents(container);
    this._renderCharts(expenseCategories, catTotals);
  }

  /**
   * Generate budgets HTML
   * @private
   */
  _getHTML(categories, catTotals) {
    const monthLabel = fmt.formatMonthKey(this.monthKey);
    const hasData = categories.some(c => c.budget) || categories.length > 0;
    const canManageShared = Data.mode !== 'account' || this.app.currentRole === 'Owner';
    const canEditBudgets = Data.mode !== 'account' || this.app.currentRole !== 'Viewer';

    return `
      <div class="space-y-6" data-view="budgets">
        <!-- Empty State - Show when no data at all -->
        ${!hasData ? `
          <div class="empty-state h-full flex items-center justify-center p-12" data-empty-state="budgets">
            <div class="text-center space-y-6">
              <div class="w-24 h-24 mx-auto rounded-full bg-primary/10 flex items-center justify-center">
                <i data-lucide="target" class="w-12 h-12 text-primary"></i>
              </div>
              <div class="space-y-2">
                <h2 class="text-2xl font-bold text-slate-900 dark:text-slate-100">No Budgets Yet</h2>
                <p class="text-slate-500 dark:text-slate-400 max-w-md mx-auto">No budgets set. Create your first budget to start tracking spending limits by category.</p>
              </div>
              <div class="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
                ${canManageShared ? `<button class="btn btn-primary btn-lg" data-action="quick-set" data-tour="set-budget" title="Click to quickly set budgets for all categories (shortcut: B)">
                  <i data-lucide="zap" class="w-5 h-5"></i>
                  <span>Quick Set Budgets</span>
                </button>` : ''}
                <a href="#dashboard" class="btn btn-secondary btn-lg" title="Go to Dashboard">
                  <i data-lucide="layout-dashboard" class="w-5 h-5"></i>
                  <span>Dashboard</span>
                </a>
              </div>
              <div class="text-xs text-slate-400 space-y-1 pt-4 border-t border-slate-200 w-full max-w-md">
                <p><kbd class="px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 rounded text-slate-600 dark:text-slate-300">B</kbd> Set Budget &nbsp; <kbd class="px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 rounded text-slate-600 dark:text-slate-300">T</kbd> Add Transaction</p>
                <p><kbd class="px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 rounded text-slate-600 dark:text-slate-300">?</kbd> Press for guided tour</p>
              </div>
            </div>
          </div>
        ` : ''}

        <!-- Header -->
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 class="text-2xl font-black text-slate-900 dark:text-slate-100">Budgets</h1>
            <p class="text-slate-500 dark:text-slate-400 mt-1">${monthLabel} • Set spending limits by category</p>
          </div>
          <div class="flex items-center gap-3">
            <button class="btn btn-secondary btn-sm" data-action="prev-month" aria-label="Previous month" data-tour="prev-month" title="Previous month (shortcut: ←)">
              <i data-lucide="chevron-left" class="w-4 h-4"></i>
            </button>
            <span class="text-sm font-medium text-slate-700 dark:text-slate-300 w-32 text-center">${monthLabel}</span>
            <button class="btn btn-secondary btn-sm" data-action="next-month" aria-label="Next month" data-tour="next-month" title="Next month (shortcut: →)">
              <i data-lucide="chevron-right" class="w-4 h-4"></i>
            </button>
          </div>
        </div>

        <!-- Budget Overview Chart -->
        <section class="card" aria-labelledby="budget-overview-title">
          <div class="p-6 border-b border-slate-200">
            <h2 id="budget-overview-title" class="text-lg font-semibold text-slate-900 dark:text-slate-100">Budget Overview</h2>
          </div>
          <div class="p-6">
            ${categories.some(c => c.budget) ? `
            <div class="chart-container" style="height: 300px;">
              <canvas id="budget-chart" aria-label="Budget vs actual spending horizontal bar chart"></canvas>
            </div>
            ` : `
            <div class="empty-state h-full flex items-center justify-center">
              <i data-lucide="target" class="w-12 h-12 text-slate-400 mb-2"></i>
              <p class="text-slate-500 text-center">No budgets set yet</p>
              ${canManageShared ? `<button class="btn btn-primary btn-sm mt-3" data-action="quick-set">
                <i data-lucide="zap" class="w-4 h-4"></i>
                Set a Budget
              </button>` : ''}
            </div>
            `}
        </section>

        <!-- Budget List -->
        <section class="card" aria-labelledby="budget-list-title">
          <div class="p-6 border-b border-slate-200 flex items-center justify-between">
            <h2 id="budget-list-title" class="text-lg font-semibold text-slate-900 dark:text-slate-100">Category Budgets</h2>
            ${canManageShared ? `<button class="btn btn-primary btn-sm" data-action="quick-set">
              <i data-lucide="zap" class="w-4 h-4"></i>
              Quick Set
            </button>` : ''}
          </div>
          <div class="divide-y divide-slate-200" id="budget-list">
            ${categories.map(cat => {
              const spent = catTotals[cat.id]?.expense || 0;
              const budget = cat.budget;
              const percent = budget ? fmt.percent(spent, budget) : 0;
              const isOver = budget && spent > budget;
              const isNear = budget && percent >= 80 && !isOver;
              const statusClass = isOver ? 'danger' : isNear ? 'amber' : 'green';
              const statusText = isOver ? 'Over budget' : isNear ? 'Near limit' : budget ? 'On track' : 'No budget';

              return `
                <div class="budget-row" data-category-id="${cat.id}">
                  <div class="budget-icon" style="background: ${escapeHTML(cat.color)}20;">
                    <i data-lucide="${escapeHTML(cat.icon)}" class="w-5 h-5" style="color: ${escapeHTML(cat.color)};"></i>
                  </div>
                  <div class="budget-info min-w-0">
                    <p class="budget-name truncate">${escapeHTML(cat.name)}</p>
                    <div class="budget-amounts">
                      <span>Spent: ${this.app.formatCurrency(spent)}</span>
                      ${budget ? `<span>•</span><span>${cat.budgetVisibility === 'private' ? 'Private budget' : 'Shared budget'}: ${this.app.formatCurrency(budget)}</span>` : '<span class="text-slate-400">• No budget set</span>'}
                    </div>
                  </div>
                  <div class="budget-progress">
                    <div class="progress-bar" style="height: 6px;" role="progressbar" aria-valuenow="${Math.min(100, percent)}" aria-valuemin="0" aria-valuemax="100" aria-label="${escapeHTML(cat.name)} budget progress">
                      <div class="progress-fill ${statusClass}" style="width: ${Math.min(100, percent)}%"></div>
                    </div>
                  </div>
                  <div class="budget-percent ${statusClass} w-24 text-right">${budget ? `${percent}%` : '—'}</div>
                  ${canEditBudgets ? `<button class="btn btn-ghost btn-icon btn-sm" data-action="edit-budget" data-category-id="${escapeHTML(cat.id)}" aria-label="Edit ${escapeHTML(cat.name)} budget">
                    <i data-lucide="edit-2" class="w-4 h-4"></i>
                  </button>` : ''}
                </div>
              `;
            }).join('')}
          </div>
        </section>

        <!-- Summary Stats -->
        <section class="card" aria-labelledby="budget-summary-title">
          <div class="p-6 border-b border-slate-200">
            <h2 id="budget-summary-title" class="text-lg font-semibold text-slate-900 dark:text-slate-100">Budget Summary</h2>
          </div>
          <div class="p-6 grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div class="stat-card">
              <p class="stat-label">Total Budgeted</p>
              <p class="stat-value">${this.app.formatCurrency(categories.reduce((sum, c) => sum + (c.budget || 0), 0))}</p>
            </div>
            <div class="stat-card expense">
              <p class="stat-label">Total Spent</p>
              <p class="stat-value">${this.app.formatCurrency(categories.reduce((sum, c) => sum + (catTotals[c.id]?.expense || 0), 0))}</p>
            </div>
            <div class="stat-card ${categories.some(c => c.budget && (catTotals[c.id]?.expense || 0) > c.budget) ? 'expense' : 'income'}">
              <p class="stat-label">Remaining</p>
              <p class="stat-value">${this.app.formatCurrency(
                categories.reduce((sum, c) => sum + ((c.budget || 0) - (catTotals[c.id]?.expense || 0)), 0)
              )}</p>
            </div>
            <div class="stat-card">
              <p class="stat-label">Categories Over</p>
              <p class="stat-value text-red-600">${categories.filter(c => c.budget && (catTotals[c.id]?.expense || 0) > c.budget).length}</p>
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
    // Month navigation
    container.querySelector('[data-action="prev-month"]')?.addEventListener('click', () => this.app.prevMonth());
    container.querySelector('[data-action="next-month"]')?.addEventListener('click', () => this.app.nextMonth());

    // Quick set budgets
    container.querySelector('[data-action="quick-set"]')?.addEventListener('click', () => this._openQuickSetModal());

    // Edit budget buttons
    container.querySelectorAll('[data-action="edit-budget"]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const categoryId = e.currentTarget.dataset.categoryId;
        this._openEditBudgetModal(categoryId);
      });
    });

    // Re-initialize Lucide icons
    if (window.lucide) {
      window.lucide.createIcons({ nodes: [container] });
    }
  }

  /**
   * Render budget charts
   * @private
   */
  _renderCharts(categories, catTotals) {
    const canvas = document.getElementById('budget-chart');
    if (!canvas) return;

    const budgetData = categories
      .filter(c => c.budget)
      .map(c => ({
        name: c.name,
        color: c.color,
        budget: c.budget,
        spent: catTotals[c.id]?.expense || 0
      }))
      .sort((a, b) => b.budget - a.budget);

    if (budgetData.length === 0) {
      // Empty state is already rendered in HTML, just clean up canvas
      if (this.charts.budget) {
        this.charts.budget.destroy();
        this.charts.budget = null;
      }
      return;
    }

    this.charts.budget = Charts.horizontalBar(canvas, {
      labels: budgetData.map(d => d.name),
      datasets: [
        {
          label: 'Budget',
          data: budgetData.map(d => d.budget),
          backgroundColor: budgetData.map(d => hexToRgba(d.color, 0.3)),
          borderColor: budgetData.map(d => d.color),
          borderWidth: 1
        },
        {
          label: 'Spent',
          data: budgetData.map(d => d.spent),
          backgroundColor: budgetData.map(d => d.color),
          borderColor: budgetData.map(d => d.color),
          borderWidth: 0
        }
      ]
    });
  }

  /**
   * Open quick set budgets modal
   * @private
   */
  _openQuickSetModal() {
    if (Data.mode === 'account' && this.app.currentRole !== 'Owner') {
      Toast.error('Only the household owner can change shared category budgets.');
      return;
    }
    const categories = Data.getCategoriesByType('expense');
    const settings = this.app.getSettings();
    const canManageShared = Data.mode !== 'account' || this.app.currentRole === 'Owner';

    const html = `
      <form id="quick-budget-form" novalidate>
        <div class="modal-header">
          <h2 id="modal-title" class="modal-title">Quick Set Budgets</h2>
          <button class="modal-close" aria-label="Close" data-modal-close>
            <i data-lucide="x" class="w-5 h-5"></i>
          </button>
        </div>
        <div class="modal-body space-y-3 max-h-[60vh] overflow-y-auto">
          <p class="text-sm text-slate-500">Enter monthly budget for each category. Leave blank for no budget.</p>
          ${categories.map(cat => `
            <div class="flex items-center gap-3 p-3 bg-slate-50 rounded-lg">
              <div class="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0" style="background: ${escapeHTML(cat.color)}20;">
                <i data-lucide="${escapeHTML(cat.icon)}" class="w-5 h-5" style="color: ${escapeHTML(cat.color)};"></i>
              </div>
              <label class="form-label mb-0 flex-1 min-w-0">${escapeHTML(cat.name)}</label>
              <div class="relative w-32">
                <span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">${settings.currency === 'PHP' ? '₱' : settings.currency === 'USD' ? '$' : settings.currency}</span>
                <input type="number" name="budget-${escapeHTML(cat.id)}" class="form-input pl-7" step="0.01" min="0" value="${cat.budget || ''}" placeholder="0" aria-label="${escapeHTML(cat.name)} budget">
              </div>
            </div>
          `).join('')}
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" data-modal-cancel>Cancel</button>
          <button type="submit" class="btn btn-primary">Save All Budgets</button>
        </div>
      </form>
    `;

    const modal = Modal.open(html, { size: 'lg' });
    if (window.lucide) window.lucide.createIcons({ nodes: [modal] });

    const form = modal.querySelector('#quick-budget-form');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const formData = new FormData(form);
      let updated = 0;
      const submit = form.querySelector('[type="submit"]');
      submit.disabled = true;

      try {
        for (const cat of categories) {
          const value = formData.get(`budget-${cat.id}`);
          const budget = value ? parseFloat(value) : null;
          const visibility = formData.get('visibility');
          if (budget !== cat.budget) {
            await Data.updateCategory(cat.id, { budget });
            updated++;
          }
        }
        if (updated > 0) Toast.success(`${updated} budget${updated > 1 ? 's' : ''} updated`);
        else Toast.info('No changes made');
        Modal.close();
        this.refresh();
      } catch (error) {
        Toast.error(error.message || 'Could not save budgets.');
        submit.disabled = false;
      }
    });

    modal.querySelector('[data-modal-cancel]')?.addEventListener('click', () => Modal.close());
    modal.querySelector('[data-modal-close]')?.addEventListener('click', () => Modal.close());
  }

  /**
   * Open edit single budget modal
   * @private
   */
  _openEditBudgetModal(categoryId) {
    if (Data.mode === 'account' && this.app.currentRole === 'Viewer') {
      Toast.error('Viewers cannot change budgets.');
      return;
    }
    const category = Data.getCategory(categoryId);
    if (!category) return;

    const settings = this.app.getSettings();
    const canManageShared = Data.mode !== 'account' || this.app.currentRole === 'Owner';
    const personalBudget = Data.getBudgets().find(budget =>
      budget.categoryId === categoryId &&
      budget.visibility === 'private' &&
      budget.createdByProfileId === this.app.currentProfile?.id
    );
    const budget = personalBudget?.amount ?? (canManageShared ? category.budget : null);
    const visibility = personalBudget || !canManageShared ? 'private' : 'shared';

    const html = `
      <form id="edit-budget-form" novalidate>
        <div class="modal-header">
          <h2 id="modal-title" class="modal-title">Edit Budget</h2>
          <button class="modal-close" aria-label="Close" data-modal-close>
            <i data-lucide="x" class="w-5 h-5"></i>
          </button>
        </div>
        <div class="modal-body space-y-4">
          <div class="flex items-center gap-3 p-3 bg-slate-50 rounded-lg">
            <div class="w-10 h-10 rounded-lg flex items-center justify-center" style="background: ${escapeHTML(category.color)}20;">
            <i data-lucide="${escapeHTML(category.icon)}" class="w-5 h-5" style="color: ${escapeHTML(category.color)};"></i>
            </div>
            <h3 class="font-semibold">${escapeHTML(category.name)}</h3>
          </div>
          <div>
            <label for="budget-amount" class="form-label">Monthly Budget</label>
            <div class="relative">
              <span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">${settings.currency === 'PHP' ? '₱' : settings.currency === 'USD' ? '$' : settings.currency}</span>
              <input type="number" id="budget-amount" name="budget" class="form-input pl-7" step="0.01" min="0" value="${budget || ''}" placeholder="0" aria-label="Budget amount">
            </div>
            <p class="text-xs text-slate-500 mt-1">Leave empty to remove budget</p>
          </div>
          <div>
            <label for="budget-visibility" class="form-label">Visibility</label>
            <select id="budget-visibility" name="visibility" class="form-select">
              ${canManageShared ? `<option value="shared" ${visibility === 'shared' ? 'selected' : ''}>Shared with household</option>` : ''}
              <option value="private" ${visibility === 'private' ? 'selected' : ''}>Private to this profile</option>
            </select>
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" data-modal-cancel>Cancel</button>
          ${budget ? `<button type="button" class="btn btn-danger" data-action="remove-budget">Remove Budget</button>` : ''}
          <button type="submit" class="btn btn-primary">Save</button>
        </div>
      </form>
    `;

    const modal = Modal.open(html, { size: 'sm' });
    if (window.lucide) window.lucide.createIcons({ nodes: [modal] });

    const form = modal.querySelector('#edit-budget-form');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const formData = new FormData(form);
      const value = formData.get('budget');
      const budget = value ? parseFloat(value) : null;
      const submit = form.querySelector('[type="submit"]');
      submit.disabled = true;
      try {
        await Data.setBudget(categoryId, budget, visibility);
        Toast.success('Budget updated');
        Modal.close();
        this.refresh();
      } catch (error) {
        Toast.error(error.message || 'Could not update budget.');
        submit.disabled = false;
      }
    });

    modal.querySelector('[data-action="remove-budget"]')?.addEventListener('click', async event => {
      event.currentTarget.disabled = true;
      try {
        await Data.setBudget(categoryId, null, visibility);
        Toast.success('Budget removed');
        Modal.close();
        this.refresh();
      } catch (error) {
        Toast.error(error.message || 'Could not remove budget.');
        event.currentTarget.disabled = false;
      }
    });

    modal.querySelector('[data-modal-cancel]')?.addEventListener('click', () => Modal.close());
    modal.querySelector('[data-modal-close]')?.addEventListener('click', () => Modal.close());

    setTimeout(() => modal.querySelector('#budget-amount')?.focus(), 100);
  }

  /**
   * Refresh view
   */
  refresh() {
    if (this.app.currentViewName === 'budgets') {
      this.render(this.app.elements.viewContainer, this.app.currentMonthKey, this.app.currentMemberFilter);
    }
  }

  /**
   * Refresh charts
   */
  refreshCharts() {
    const settings = this.app.getSettings();
    const expenseCategories = Data.getCategoriesByType('expense');
    const catTotals = Data.getCategoryTotals(this.app.currentMonthKey, settings.monthStart);
    this._renderCharts(expenseCategories, catTotals);
  }

  /**
   * Clean up
   */
  destroy() {
    Object.values(this.charts).forEach(chart => chart?.destroy?.());
    this.charts = {};
  }
}

/**
 * Convert hex to rgba
 */
function hexToRgba(hex, alpha) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}