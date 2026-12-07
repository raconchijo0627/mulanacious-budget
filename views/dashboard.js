/**
 * Dashboard View - Overview of finances for current month
 */

import { fmt, dom, escapeHTML } from '../utils.js';
import { Charts } from '../components/charts.js';
import { Data } from '../data.js';

export class DashboardView {
  constructor(app) {
    this.app = app;
    this.charts = {};
  }

  /**
   * Render dashboard view
   * @param {HTMLElement} container - Container element
   * @param {string} monthKey - Current month key
   * @param {string|null} memberFilter - Member filter
   */
  render(container, monthKey, memberFilter) {
    const summary = this.app.Data?.getDashboardSummary?.(monthKey, this.app.getSettings().monthStart) ||
                    this._computeSummary(monthKey);

    container.innerHTML = this._getHTML(summary, monthKey);
    this._bindEvents(container);
    this._renderCharts(summary, monthKey);
  }

  /**
   * Compute dashboard summary from data
   * @private
   */
  _computeSummary(monthKey) {
    const settings = this.app.getSettings();
    const { income, expense, net } = Data.getIncomeExpense(monthKey, settings.monthStart);
    const categoryTotals = Data.getCategoryTotals(monthKey, settings.monthStart);
    const categories = Data.getCategories();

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

    const goals = Data.getGoals().filter(g => g.current < g.target);

    return { income, expense, net, savingsRate: income > 0 ? fmt.percent(net, income) : 0, topExpenses, goals };
  }

  /**
   * Generate dashboard HTML
   * @private
   */
  _getHTML(summary, monthKey) {
    const { income, expense, net, savingsRate, topExpenses, goals } = summary;
    const monthLabel = fmt.formatMonthKey(monthKey);
    const netClass = net >= 0 ? 'text-green-600' : 'text-red-600';
    const netPrefix = net >= 0 ? '+' : '';
    const hasData = income > 0 || expense > 0 || goals.length > 0;
    const canWrite = Data.mode !== 'account' || this.app.currentRole !== 'Viewer';

    return `
      <div class="space-y-6" data-view="dashboard">
        <!-- Empty State - Show when no data at all -->
        ${!hasData ? `
          <div class="empty-state h-full flex items-center justify-center p-12" data-empty-state="dashboard">
            <div class="text-center space-y-6">
              <div class="w-24 h-24 mx-auto rounded-full bg-primary/10 flex items-center justify-center">
                <i data-lucide="wallet" class="w-12 h-12 text-primary"></i>
              </div>
              <div class="space-y-2">
                <h2 class="text-2xl font-bold text-slate-900 dark:text-slate-100">Start with one transaction</h2>
                <p class="text-slate-500 dark:text-slate-400 max-w-md mx-auto">Add income or an expense to see your monthly overview here. You can set a budget or savings goal anytime.</p>
              </div>
              ${canWrite ? `<div class="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
                <button class="btn btn-primary btn-lg" data-action="add-transaction" data-tour="add-transaction" title="Click to add your first income or expense entry (shortcut: T)">
                  <i data-lucide="plus" class="w-5 h-5"></i>
                  <span>Add Transaction</span>
                </button>
                <button class="btn btn-secondary btn-lg" data-action="add-goal" data-tour="add-goal" title="Create a savings goal for a big purchase or emergency fund">
                  <i data-lucide="flag" class="w-5 h-5"></i>
                  <span>Create Goal</span>
                </button>
                <button class="btn btn-secondary btn-lg" data-action="set-budget" data-tour="set-budget" title="Set monthly spending limits for categories">
                  <i data-lucide="target" class="w-5 h-5"></i>
                  <span>Set Budget</span>
                </button>
              </div>
              <div class="text-xs text-slate-400 space-y-1 pt-4 border-t border-slate-200 w-full max-w-md">
                <p><kbd class="px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 rounded text-slate-600 dark:text-slate-300">T</kbd> Add Transaction &nbsp; <kbd class="px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 rounded text-slate-600 dark:text-slate-300">G</kbd> Create Goal &nbsp; <kbd class="px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 rounded text-slate-600 dark:text-slate-300">B</kbd> Set Budget</p>
                <p><kbd class="px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 rounded text-slate-600 dark:text-slate-300">?</kbd> Press for guided tour</p>
              </div>` : ''}
            </div>
          </div>
        ` : ''}

        ${hasData ? `
        <!-- Header -->
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 class="text-2xl font-black text-slate-900 dark:text-slate-100">Dashboard</h1>
            <p class="text-slate-500 dark:text-slate-400 mt-1">${monthLabel} Overview</p>
          </div>
          <div class="flex items-center gap-3">
            <button class="btn btn-secondary btn-sm" data-action="prev-month" aria-label="Previous month" title="Previous month (shortcut: ←)">
              <i data-lucide="chevron-left" class="w-4 h-4"></i>
            </button>
            <span class="text-sm font-medium text-slate-700 dark:text-slate-300 w-32 text-center" data-month-label>${monthLabel}</span>
            <button class="btn btn-secondary btn-sm" data-action="next-month" aria-label="Next month" title="Next month (shortcut: →)">
              <i data-lucide="chevron-right" class="w-4 h-4"></i>
            </button>
            ${canWrite ? `<button class="btn btn-primary" data-action="add-transaction" data-tour="add-transaction" title="Add a new income or expense transaction (shortcut: T)">
              <i data-lucide="plus" class="w-4 h-4"></i>
              <span>Add Transaction</span>
            </button>` : ''}
          </div>
        </div>
        ` : ''}

        ${hasData ? `
        <!-- Stat Cards -->
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-4" role="list" aria-label="Financial summary">
          <article class="stat-card income" role="listitem">
            <p class="stat-label">Income</p>
            <p class="stat-value text-green-600">${this.app.formatCurrency(income)}</p>
            <p class="stat-trend positive">This month</p>
          </article>
          <article class="stat-card expense" role="listitem">
            <p class="stat-label">Expenses</p>
            <p class="stat-value text-red-600">${this.app.formatCurrency(expense)}</p>
            <p class="stat-trend negative">This month</p>
          </article>
          <article class="stat-card net" role="listitem">
            <p class="stat-label">Income minus expenses</p>
            <p class="stat-value ${netClass}">${netPrefix}${this.app.formatCurrency(net)}</p>
            <p class="stat-trend ${net >= 0 ? 'positive' : 'negative'}">${net >= 0 ? 'Left over this month' : 'Spent over income this month'}</p>
          </article>
          <article class="stat-card savings" role="listitem">
            <p class="stat-label">Savings Rate</p>
            <p class="stat-value text-amber-600">${savingsRate}%</p>
            <p class="stat-trend">Money left as a share of income</p>
          </article>
        </div>

        <!-- Main Content Grid -->
        <div class="grid dashboard-layout xl:grid-cols-3 gap-6">
          <!-- Left Column: Category Spending + Quick Actions -->
          <div class="xl:col-span-2 space-y-6">
            <!-- Spending by Category Chart -->
            <section class="card" aria-labelledby="spending-title">
              <div class="p-6 border-b border-slate-200">
                <div class="flex items-center justify-between">
                  <h2 id="spending-title" class="text-lg font-semibold text-slate-900 dark:text-slate-100">Spending by Category</h2>
                  <a href="#budgets" class="text-sm text-sky-600 hover:text-sky-700 font-medium">View Budgets →</a>
                </div>
              </div>
              <div class="p-6">
                <div class="chart-container" style="height: 280px;">
                  <canvas id="spending-chart" aria-label="Spending by category doughnut chart"></canvas>
                </div>
                <!-- Legend will be rendered by Chart.js -->
              </div>
            </section>

            <!-- Top Expenses -->
            <section class="card" aria-labelledby="top-expenses-title">
              <div class="p-6 border-b border-slate-200">
                <h2 id="top-expenses-title" class="text-lg font-semibold text-slate-900 dark:text-slate-100">Top Expenses</h2>
              </div>
              <div class="divide-y divide-slate-200">
                ${topExpenses.length > 0 ? topExpenses.map(cat => `
                  <div class="p-4 flex items-center justify-between hover:bg-slate-50">
                    <div class="flex items-center gap-3">
                      <div class="w-10 h-10 rounded-lg flex items-center justify-center" style="background: ${escapeHTML(cat.color)}20;">
                        <i data-lucide="${escapeHTML(cat.icon)}" class="w-5 h-5" style="color: ${escapeHTML(cat.color)};"></i>
                      </div>
                      <div>
                        <p class="font-medium text-slate-900 dark:text-slate-100">${escapeHTML(cat.name)}</p>
                        <p class="text-sm text-slate-500">${cat.budget ? `Budget: ${this.app.formatCurrency(cat.budget)}` : 'No budget set'}</p>
                      </div>
                    </div>
                    <div class="text-right">
                      <p class="font-semibold text-slate-900 dark:text-slate-100">${this.app.formatCurrency(cat.spent)}</p>
                      ${cat.budget ? `
                        <div class="progress-bar w-32 mt-1" style="height: 4px;">
                          <div class="progress-fill ${cat.percent >= 100 ? 'red' : cat.percent >= 80 ? 'amber' : 'green'}" style="width: ${Math.min(100, cat.percent)}%"></div>
                        </div>
                        <p class="text-xs text-slate-500 mt-0.5">${cat.percent}% of budget</p>
                      ` : ''}
                    </div>
                  </div>
                `).join('') : `
                  <div class="p-8 text-center text-slate-500">
                    <i data-lucide="receipt" class="w-12 h-12 mx-auto mb-2 opacity-30"></i>
                    <p>No expenses this month</p>
                  </div>
                `}
              </div>
            </section>
          </div>

          <!-- Right Column: Goals + Income vs Expense -->
          <div class="space-y-6">
            <!-- Active Goals -->
            <section class="card" aria-labelledby="goals-title">
              <div class="p-6 border-b border-slate-200 flex items-center justify-between">
                <h2 id="goals-title" class="text-lg font-semibold text-slate-900 dark:text-slate-100">Savings Goals</h2>
                <a href="#goals" class="text-sm text-sky-600 hover:text-sky-700 font-medium">View All →</a>
              </div>
              <div class="p-6 space-y-4">
                ${goals.length > 0 ? goals.slice(0, 3).map(goal => {
                  const percent = fmt.percent(goal.current, goal.target);
                  const remaining = goal.target - goal.current;
                  const deadline = new Date(goal.deadline);
                  const monthsLeft = Math.max(1, Math.ceil((deadline - new Date()) / (1000 * 60 * 60 * 24 * 30)));
                  const monthlyNeeded = remaining / monthsLeft;

                  return `
                    <article class="goal-card" data-goal-id="${goal.id}">
                      <div class="goal-header">
                        <h3 class="goal-name">${escapeHTML(goal.name)}</h3>
                        <span class="badge ${percent >= 100 ? 'badge-income' : 'badge-expense'}">${percent}%</span>
                      </div>
                      <svg class="goal-progress-ring" viewBox="0 0 80 80" aria-label="Progress: ${percent}%">
                        <circle class="progress-ring-bg" cx="40" cy="40" r="36"></circle>
                        <circle class="progress-ring-fill ${percent >= 100 ? 'green' : percent >= 75 ? 'amber' : 'blue'}"
                          cx="40" cy="40" r="36"
                          stroke-dasharray="${2 * Math.PI * 36}"
                          stroke-dashoffset="${2 * Math.PI * 36 * (1 - percent / 100)}"
                        ></circle>
                      </svg>
                      <div class="goal-details">
                        <div>
                          <p class="goal-detail-label">Saved</p>
                          <p class="goal-detail-value">${this.app.formatCurrency(goal.current)}</p>
                        </div>
                        <div>
                          <p class="goal-detail-label">Target</p>
                          <p class="goal-detail-value">${this.app.formatCurrency(goal.target)}</p>
                        </div>
                        <div>
                          <p class="goal-detail-label">Remaining</p>
                          <p class="goal-detail-value text-red-600">${this.app.formatCurrency(remaining)}</p>
                        </div>
                        <div>
                          <p class="goal-detail-label">Deadline</p>
                          <p class="goal-detail-value">${fmt.date(goal.deadline, { month: 'short', year: 'numeric' })}</p>
                        </div>
                      </div>
                      <p class="goal-projected">
                        Need <strong>${this.app.formatCurrency(monthlyNeeded)}/month</strong> to reach goal
                      </p>
                    </article>
                  `;
                }).join('') : `
                  <div class="text-center py-8 text-slate-500">
                    <i data-lucide="flag" class="w-12 h-12 mx-auto mb-2 opacity-30"></i>
                    <p>No active goals</p>
                    ${canWrite ? '<button class="btn btn-primary btn-sm mt-3" data-action="add-goal">Create Goal</button>' : ''}
                  </div>
                `}
              </div>
            </section>

            <!-- Income vs Expense Mini Chart -->
            <section class="card" aria-labelledby="trend-title">
              <div class="p-6 border-b border-slate-200">
                <h2 id="trend-title" class="text-lg font-semibold text-slate-900 dark:text-slate-100">Monthly Trend</h2>
              </div>
              <div class="p-6">
                <div class="chart-container-sm">
                  <canvas id="trend-chart" aria-label="Income vs expense trend line chart"></canvas>
                </div>
              </div>
            </section>
          </div>
        </div>

        <!-- Quick Actions -->
        ${canWrite ? `<section class="card" aria-labelledby="quick-actions-title">
          <div class="p-6 border-b border-slate-200">
            <h2 id="quick-actions-title" class="text-lg font-semibold text-slate-900 dark:text-slate-100">Quick Actions</h2>
          </div>
          <div class="p-6 grid grid-cols-2 sm:grid-cols-4 gap-3">
            <button class="btn btn-secondary text-left p-4 hover:bg-slate-50" data-action="add-transaction">
              <div class="w-10 h-10 rounded-lg bg-sky-100 flex items-center justify-center mb-2">
                <i data-lucide="plus" class="w-5 h-5 text-sky-600"></i>
              </div>
              <p class="font-medium">Add Transaction</p>
              <p class="text-xs text-slate-500">Log income or expense</p>
            </button>
            <button class="btn btn-secondary text-left p-4 hover:bg-slate-50" data-action="add-goal">
              <div class="w-10 h-10 rounded-lg bg-amber-100 flex items-center justify-center mb-2">
                <i data-lucide="flag" class="w-5 h-5 text-amber-600"></i>
              </div>
              <p class="font-medium">Create Goal</p>
              <p class="text-xs text-slate-500">Set a savings target</p>
            </button>
            <button class="btn btn-secondary text-left p-4 hover:bg-slate-50" data-action="set-budget">
              <div class="w-10 h-10 rounded-lg bg-green-100 flex items-center justify-center mb-2">
                <i data-lucide="target" class="w-5 h-5 text-green-600"></i>
              </div>
              <p class="font-medium">Set Budget</p>
              <p class="text-xs text-slate-500">Limit category spending</p>
            </button>
            <button class="btn btn-secondary text-left p-4 hover:bg-slate-50" data-action="view-insights">
              <div class="w-10 h-10 rounded-lg bg-purple-100 flex items-center justify-center mb-2">
                <i data-lucide="bar-chart-2" class="w-5 h-5 text-purple-600"></i>
              </div>
              <p class="font-medium">View Insights</p>
              <p class="text-xs text-slate-500">Analyze spending patterns</p>
            </button>
          </div>
        </section>` : ''}
        ` : ''}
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

    // Quick actions
    container.querySelectorAll('[data-action="add-transaction"]').forEach(btn => {
      btn.addEventListener('click', () => this.app.showAddTransactionModal());
    });
    container.querySelector('[data-action="add-goal"]')?.addEventListener('click', () => {
      this.app.Router?.go?.('goals');
      setTimeout(() => this.app.currentView?.openAddModal?.(), 100);
    });
    container.querySelector('[data-action="set-budget"]')?.addEventListener('click', () => {
      this.app.Router?.go?.('budgets');
    });
    container.querySelector('[data-action="view-insights"]')?.addEventListener('click', () => {
      this.app.Router?.go?.('insights');
    });

    // Re-initialize Lucide icons
    if (window.lucide) {
      window.lucide.createIcons({ nodes: [container] });
    }
  }

  /**
   * Render charts
   * @private
   */
  _renderCharts(summary, monthKey) {
    const settings = this.app.getSettings();

    // Spending by Category - Doughnut Chart
    const spendingCanvas = document.getElementById('spending-chart');
    if (spendingCanvas) {
      const categories = Data.getCategoriesByType('expense');
      const catTotals = Data.getCategoryTotals(monthKey, settings.monthStart);

      const chartData = categories
        .map(c => ({ name: c.name, color: c.color, amount: catTotals[c.id]?.expense || 0 }))
        .filter(c => c.amount > 0)
        .sort((a, b) => b.amount - a.amount);

      if (chartData.length > 0) {
        this.charts.spending = Charts.doughnut(spendingCanvas, {
          labels: chartData.map(c => c.name),
          datasets: [{
            data: chartData.map(c => c.amount),
            backgroundColor: chartData.map(c => c.color)
          }]
        });
      } else {
        spendingCanvas.parentElement.innerHTML = `
          <div class="empty-state h-full flex items-center justify-center">
            <i data-lucide="pie-chart" class="w-12 h-12"></i>
            <p>No spending data for this month</p>
          </div>
        `;
        if (window.lucide) window.lucide.createIcons({ nodes: [spendingCanvas.parentElement] });
      }
    }

    // Income vs Expense Trend - Line Chart
    const trendCanvas = document.getElementById('trend-chart');
    if (trendCanvas) {
      const monthKeys = fmt.monthKeys(6, settings.monthStart).reverse();
      const monthlyData = monthKeys.map(key => {
        const { income, expense } = Data.getIncomeExpense(key, settings.monthStart);
        return { month: key, income, expense };
      });

      this.charts.trend = Charts.line(trendCanvas, {
        labels: monthlyData.map(d => fmt.formatMonthKey(d.month)),
        datasets: [
          {
            label: 'Income',
            data: monthlyData.map(d => d.income),
            borderColor: CHART_COLORS.success,
            backgroundColor: CHART_COLORS.success
          },
          {
            label: 'Expenses',
            data: monthlyData.map(d => d.expense),
            borderColor: CHART_COLORS.danger,
            backgroundColor: CHART_COLORS.danger
          }
        ]
      }, {
        plugins: {
          tooltip: {
            callbacks: {
              label: (ctx) => `${ctx.dataset.label}: ${this.app.formatCurrency(ctx.raw)}`
            }
          }
        }
      });
    }
  }

  /**
   * Refresh view data
   */
  refresh() {
    if (this.app.currentViewName === 'dashboard') {
      this.render(this.app.elements.viewContainer, this.app.currentMonthKey, this.app.currentMemberFilter);
    }
  }

  /**
   * Refresh charts only
   */
  refreshCharts() {
    const summary = this._computeSummary(this.app.currentMonthKey);
    this._renderCharts(summary, this.app.currentMonthKey);
  }

  /**
   * Clean up charts
   */
  destroy() {
    Object.values(this.charts).forEach(chart => chart?.destroy?.());
    this.charts = {};
  }
}

// Chart colors for inline use
const CHART_COLORS = {
  primary: '#0EA5E9',
  success: '#22C55E',
  warning: '#F59E0B',
  danger: '#EF4444',
  purple: '#A855F7',
  pink: '#EC4899',
  cyan: '#06B6D4',
  indigo: '#6366F1',
  orange: '#F97316',
  teal: '#14B8A6'
};