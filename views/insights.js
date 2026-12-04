/**
 * Insights View - 4-chart dashboard for spending analysis
 */

import { fmt, dom } from '../utils.js';
import { Charts } from '../components/charts.js';
import { Data } from '../data.js';

export class InsightsView {
  constructor(app) {
    this.app = app;
    this.charts = {};
    this.currentPeriod = 6; // months
  }

  /**
   * Render insights view
   * @param {HTMLElement} container - Container element
   * @param {string} monthKey - Current month key
   * @param {string|null} memberFilter - Member filter
   */
  render(container, monthKey, memberFilter) {
    this.monthKey = monthKey;
    const insights = Data.getInsightsData(this.currentPeriod, this.app.getSettings().monthStart);

    container.innerHTML = this._getHTML(insights);
    this._bindEvents(container);
    this._renderCharts(insights);
  }

  /**
   * Generate insights HTML
   * @private
   */
  _getHTML(insights) {
    const { monthly, categoryBreakdown, memberComparison, netWorthTrend } = insights;
    const settings = this.app.getSettings();

    // Calculate totals for summary cards
    const totalIncome = monthly.reduce((sum, m) => sum + m.income, 0);
    const totalExpense = monthly.reduce((sum, m) => sum + m.expense, 0);
    const avgMonthlyNet = monthly.reduce((sum, m) => sum + m.net, 0) / monthly.length;
    const savingsRate = totalIncome > 0 ? fmt.percent(totalIncome - totalExpense, totalIncome) : 0;

    // Top category
    const topCategory = categoryBreakdown[0];

    return `
      <div class="space-y-6" data-view="insights">
        <!-- Header -->
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 class="text-2xl font-black text-slate-900 dark:text-slate-100">Insights</h1>
            <p class="text-slate-500 dark:text-slate-400 mt-1">Analyze your spending patterns and trends</p>
          </div>
          <div class="flex items-center gap-3">
            <label for="insights-period" class="text-sm text-slate-500">Period:</label>
            <select id="insights-period" class="form-select form-select-sm w-auto" aria-label="Time period">
              <option value="3" ${this.currentPeriod === 3 ? 'selected' : ''}>3 Months</option>
              <option value="6" ${this.currentPeriod === 6 ? 'selected' : 'selected'}>6 Months</option>
              <option value="12" ${this.currentPeriod === 12 ? 'selected' : ''}>12 Months</option>
            </select>
          </div>
        </div>

        <!-- Summary Cards -->
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-4" role="list" aria-label="Insights summary">
          <article class="stat-card income" role="listitem">
            <p class="stat-label">Total Income</p>
            <p class="stat-value text-green-600">${this.app.formatCurrency(totalIncome)}</p>
            <p class="stat-trend">${monthly.length} months</p>
          </article>
          <article class="stat-card expense" role="listitem">
            <p class="stat-label">Total Expenses</p>
            <p class="stat-value text-red-600">${this.app.formatCurrency(totalExpense)}</p>
            <p class="stat-trend">${monthly.length} months</p>
          </article>
          <article class="stat-card net" role="listitem">
            <p class="stat-label">Avg Monthly Net</p>
            <p class="stat-value ${avgMonthlyNet >= 0 ? 'text-green-600' : 'text-red-600'}">${avgMonthlyNet >= 0 ? '+' : ''}${this.app.formatCurrency(avgMonthlyNet)}</p>
            <p class="stat-trend">Per month average</p>
          </article>
          <article class="stat-card savings" role="listitem">
            <p class="stat-label">Savings Rate</p>
            <p class="stat-value text-amber-600">${savingsRate}%</p>
            <p class="stat-trend">${savingsRate >= 20 ? 'Great!' : savingsRate >= 10 ? 'Good' : 'Needs work'}</p>
          </article>
        </div>

        <!-- Chart Grid: 2x2 -->
        <div class="grid lg:grid-cols-2 gap-6">
          <!-- Chart 1: Spending by Category (Doughnut) -->
          <section class="card" aria-labelledby="category-chart-title">
            <div class="p-6 border-b border-slate-200">
              <h2 id="category-chart-title" class="text-lg font-semibold text-slate-900 dark:text-slate-100">Spending by Category</h2>
            </div>
            <div class="p-6">
              <div class="chart-container" style="height: 300px;">
                <canvas id="category-chart" aria-label="Spending by category doughnut chart"></canvas>
              </div>
              ${categoryBreakdown.length > 0 ? `
                <div class="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-2 text-sm" role="list" aria-label="Category breakdown">
                  ${categoryBreakdown.slice(0, 6).map((cat, i) => `
                    <div class="flex items-center gap-2 p-2 bg-slate-50 rounded" role="listitem">
                      <div class="w-6 h-6 rounded flex items-center justify-center flex-shrink-0" style="background: ${cat.color}20;">
                        <i data-lucide="${cat.icon}" class="w-4 h-4" style="color: ${cat.color};"></i>
                      </div>
                      <span class="font-medium truncate">${cat.name}</span>
                      <span class="ml-auto font-semibold" style="color: ${cat.color};">${this.app.formatCurrency(cat.amount)}</span>
                    </div>
                  `).join('')}
                </div>
              ` : '<p class="text-center text-slate-500 py-8">No spending data</p>'}
            </div>
          </section>

          <!-- Chart 2: Income vs Expense Trend (Line) -->
          <section class="card" aria-labelledby="trend-chart-title">
            <div class="p-6 border-b border-slate-200">
              <h2 id="trend-chart-title" class="text-lg font-semibold text-slate-900 dark:text-slate-100">Income vs Expenses</h2>
            </div>
            <div class="p-6">
              <div class="chart-container" style="height: 300px;">
                <canvas id="trend-chart" aria-label="Income vs expense trend line chart"></canvas>
              </div>
            </div>
          </section>

          <!-- Chart 3: Monthly Comparison (Bar) -->
          <section class="card" aria-labelledby="monthly-chart-title">
            <div class="p-6 border-b border-slate-200">
              <h2 id="monthly-chart-title" class="text-lg font-semibold text-slate-900 dark:text-slate-100">Monthly Comparison</h2>
            </div>
            <div class="p-6">
              <div class="chart-container" style="height: 300px;">
                <canvas id="monthly-chart" aria-label="Monthly income and expense bar chart"></canvas>
              </div>
            </div>
          </section>

          <!-- Chart 4: Member Comparison (Stacked Bar) -->
          <section class="card" aria-labelledby="member-chart-title">
            <div class="p-6 border-b border-slate-200">
              <h2 id="member-chart-title" class="text-lg font-semibold text-slate-900 dark:text-slate-100">Member Comparison</h2>
            </div>
            <div class="p-6">
              <div class="chart-container" style="height: 300px;">
                <canvas id="member-chart" aria-label="Family member spending comparison stacked bar chart"></canvas>
              </div>
              ${memberComparison.length > 1 ? `
                <div class="mt-4 grid grid-cols-2 gap-2 text-sm" role="list" aria-label="Member breakdown">
                  ${memberComparison.map(member => `
                    <div class="p-3 bg-slate-50 rounded" role="listitem">
                      <div class="flex items-center gap-2 mb-1">
                        <div class="w-3 h-3 rounded-full" style="background: ${member.color};"></div>
                        <span class="font-medium">${member.name}</span>
                      </div>
                      <div class="flex justify-between text-xs text-slate-600">
                        <span>Income: ${this.app.formatCurrency(member.income)}</span>
                        <span>Expenses: ${this.app.formatCurrency(member.expense)}</span>
                      </div>
                      <div class="text-xs text-slate-600">
                        Net: <span class="${member.income - member.expense >= 0 ? 'text-green-600' : 'text-red-600'}">${this.app.formatCurrency(member.income - member.expense)}</span>
                      </div>
                    </div>
                  `).join('')}
                </div>
              ` : ''}
            </div>
          </section>
        </div>

        <!-- Additional Insights -->
        <div class="grid lg:grid-cols-2 gap-6">
          <!-- Net Worth Trend -->
          <section class="card" aria-labelledby="networth-chart-title">
            <div class="p-6 border-b border-slate-200">
              <h2 id="networth-chart-title" class="text-lg font-semibold text-slate-900 dark:text-slate-100">Net Worth Trend</h2>
            </div>
            <div class="p-6">
              <div class="chart-container" style="height: 280px;">
                <canvas id="networth-chart" aria-label="Cumulative net worth trend line chart"></canvas>
              </div>
            </div>
          </section>

          <!-- Top Insights -->
          <section class="card" aria-labelledby="top-insights-title">
            <div class="p-6 border-b border-slate-200">
              <h2 id="top-insights-title" class="text-lg font-semibold text-slate-900 dark:text-slate-100">Key Insights</h2>
            </div>
            <div class="p-6 space-y-4" id="insights-list">
              ${this._generateInsights(monthly, categoryBreakdown, memberComparison, netWorthTrend).map(insight => `
                <div class="flex items-start gap-3 p-4 bg-slate-50 rounded-lg">
                  <div class="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0" style="background: ${insight.color}20;">
                    <i data-lucide="${insight.icon}" class="w-5 h-5" style="color: ${insight.color};"></i>
                  </div>
                  <div>
                    <p class="font-medium text-slate-900 dark:text-slate-100">${insight.title}</p>
                    <p class="text-sm text-slate-600 dark:text-slate-400 mt-1">${insight.description}</p>
                  </div>
                </div>
              `).join('')}
            </div>
          </section>
        </div>
      </div>
    `;
  }

  /**
   * Generate insight cards
   * @private
   */
  _generateInsights(monthly, categoryBreakdown, memberComparison, netWorthTrend) {
    const insights = [];
    const settings = this.app.getSettings();

    // Insight 1: Top spending category
    if (categoryBreakdown.length > 0) {
      const top = categoryBreakdown[0];
      const totalExpense = categoryBreakdown.reduce((sum, c) => sum + c.amount, 0);
      const topPercent = fmt.percent(top.amount, totalExpense);
      insights.push({
        icon: 'target',
        color: top.color,
        title: `Top Category: ${top.name}`,
        description: `Accounts for ${topPercent}% of your spending (${this.app.formatCurrency(top.amount)}). ${topPercent > 30 ? 'Consider setting a budget for this category.' : 'Well distributed across categories.'}`
      });
    }

    // Insight 2: Savings trend
    const recentMonths = monthly.slice(-3);
    const avgRecentNet = recentMonths.reduce((sum, m) => sum + m.net, 0) / recentMonths.length;
    const avgOlderNet = monthly.slice(0, -3).reduce((sum, m) => sum + m.net, 0) / Math.max(1, monthly.length - 3);
    const trendImproving = avgRecentNet > avgOlderNet;

    insights.push({
      icon: trendImproving ? 'trending-up' : 'trending-down',
      color: trendImproving ? '#22C55E' : '#EF4444',
      title: trendImproving ? 'Savings Improving' : 'Savings Declining',
      description: `Your 3-month average net is ${this.app.formatCurrency(avgRecentNet)} vs ${this.app.formatCurrency(avgOlderNet)} previously. ${trendImproving ? 'Keep up the good work!' : 'Review recent expenses for savings opportunities.'}`
    });

    // Insight 3: Income vs Expense ratio
    const totalIncome = monthly.reduce((sum, m) => sum + m.income, 0);
    const totalExpense = monthly.reduce((sum, m) => sum + m.expense, 0);
    const ratio = totalIncome > 0 ? totalExpense / totalIncome : 0;

    if (ratio > 1) {
      insights.push({
        icon: 'alert-triangle',
        color: '#EF4444',
        title: 'Spending Exceeds Income',
        description: `You've spent ${fmt.percent(totalExpense, totalIncome)}% of your income over ${monthly.length} months. Focus on reducing discretionary expenses.`
      });
    } else if (ratio > 0.8) {
      insights.push({
        icon: 'alert-circle',
        color: '#F59E0B',
        title: 'High Expense Ratio',
        description: `Expenses are ${fmt.percent(totalExpense, totalIncome)}% of income. Aim for under 80% to build savings faster.`
      });
    } else {
      insights.push({
        icon: 'check-circle',
        color: '#22C55E',
        title: 'Healthy Expense Ratio',
        description: `Expenses are only ${fmt.percent(totalExpense, totalIncome)}% of income. You're saving ${fmt.percent(1 - ratio, 1)}% - excellent!`
      });
    }

    // Insight 4: Net worth trend
    if (netWorthTrend.length >= 2) {
      const current = netWorthTrend[netWorthTrend.length - 1].netWorth;
      const previous = netWorthTrend[0].netWorth;
      const change = current - previous;
      const growing = change > 0;

      insights.push({
        icon: growing ? 'trending-up' : 'trending-down',
        color: growing ? '#22C55E' : '#EF4444',
        title: growing ? 'Net Worth Growing' : 'Net Worth Declining',
        description: `Cumulative net worth ${growing ? 'increased' : 'decreased'} by ${this.app.formatCurrency(Math.abs(change))} over ${monthly.length} months. Current: ${this.app.formatCurrency(current)}.`
      });
    }

    // Insight 5: Member spending (if multiple members)
    if (memberComparison.length > 1) {
      const topSpender = memberComparison.reduce((max, m) => m.expense > max.expense ? m : max);
      const lowestSpender = memberComparison.reduce((min, m) => m.expense < min.expense ? m : min);

      if (topSpender.expense > lowestSpender.expense * 2) {
        insights.push({
          icon: 'users',
          color: '#A855F7',
          title: `Spending Imbalance`,
          description: `${topSpender.name} spends ${fmt.percent(topSpender.expense, lowestSpender.expense)}% more than ${lowestSpender.name}. Consider reviewing shared expenses.`
        });
      }
    }

    return insights.slice(0, 4);
  }

  /**
   * Bind event listeners
   * @private
   */
  _bindEvents(container) {
    // Period selector
    const periodSelect = container.querySelector('#insights-period');
    periodSelect?.addEventListener('change', (e) => {
      this.currentPeriod = parseInt(e.target.value);
      this.refresh();
    });

    // Re-initialize Lucide icons
    if (window.lucide) {
      window.lucide.createIcons({ nodes: [container] });
    }
  }

  /**
   * Render all charts
   * @private
   */
  _renderCharts(insights) {
    const { monthly, categoryBreakdown, memberComparison, netWorthTrend } = insights;
    const settings = this.app.getSettings();

    // Chart 1: Category Breakdown (Doughnut)
    const catCanvas = document.getElementById('category-chart');
    if (catCanvas && categoryBreakdown.length > 0) {
      this.charts.category = Charts.doughnut(catCanvas, {
        labels: categoryBreakdown.map(c => c.name),
        datasets: [{
          data: categoryBreakdown.map(c => c.amount),
          backgroundColor: categoryBreakdown.map(c => c.color)
        }]
      });
    } else if (catCanvas) {
      catCanvas.parentElement.innerHTML = '<div class="empty-state h-full flex items-center justify-center"><i data-lucide="pie-chart" class="w-12 h-12"></i><p>No spending data</p></div>';
      if (window.lucide) window.lucide.createIcons({ nodes: [catCanvas.parentElement] });
    }

    // Chart 2: Income vs Expense Trend (Line)
    const trendCanvas = document.getElementById('trend-chart');
    if (trendCanvas) {
      this.charts.trend = Charts.line(trendCanvas, {
        labels: monthly.map(m => fmt.formatMonthKey(m.month)),
        datasets: [
          {
            label: 'Income',
            data: monthly.map(m => m.income),
            borderColor: '#22C55E',
            backgroundColor: '#22C55E'
          },
          {
            label: 'Expenses',
            data: monthly.map(m => m.expense),
            borderColor: '#EF4444',
            backgroundColor: '#EF4444'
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

    // Chart 3: Monthly Comparison (Grouped Bar)
    const monthlyCanvas = document.getElementById('monthly-chart');
    if (monthlyCanvas) {
      this.charts.monthly = Charts.bar(monthlyCanvas, {
        labels: monthly.map(m => fmt.formatMonthKey(m.month)),
        datasets: [
          {
            label: 'Income',
            data: monthly.map(m => m.income),
            backgroundColor: 'rgba(34, 197, 94, 0.8)',
            borderColor: '#22C55E'
          },
          {
            label: 'Expenses',
            data: monthly.map(m => m.expense),
            backgroundColor: 'rgba(239, 68, 68, 0.8)',
            borderColor: '#EF4444'
          }
        ]
      }, {
        scales: {
          y: {
            beginAtZero: true
          }
        }
      });
    }

    // Chart 4: Member Comparison (Stacked Bar)
    const memberCanvas = document.getElementById('member-chart');
    if (memberCanvas && memberComparison.length > 0) {
      this.charts.member = Charts.stackedBar(memberCanvas, {
        labels: memberComparison.map(m => m.name),
        datasets: [
          {
            label: 'Income',
            data: memberComparison.map(m => m.income),
            backgroundColor: memberComparison.map(m => hexToRgba(m.color, 0.6)),
            borderColor: memberComparison.map(m => m.color)
          },
          {
            label: 'Expenses',
            data: memberComparison.map(m => m.expense),
            backgroundColor: memberComparison.map(m => hexToRgba(m.color, 0.9)),
            borderColor: memberComparison.map(m => m.color)
          }
        ]
      });
    } else if (memberCanvas) {
      memberCanvas.parentElement.innerHTML = '<div class="empty-state h-full flex items-center justify-center"><i data-lucide="users" class="w-12 h-12"></i><p>Add family members to compare</p></div>';
      if (window.lucide) window.lucide.createIcons({ nodes: [memberCanvas.parentElement] });
    }

    // Chart 5: Net Worth Trend (Line)
    const nwCanvas = document.getElementById('networth-chart');
    if (nwCanvas && netWorthTrend.length > 0) {
      this.charts.networth = Charts.line(nwCanvas, {
        labels: netWorthTrend.map(n => fmt.formatMonthKey(n.month)),
        datasets: [{
          label: 'Net Worth',
          data: netWorthTrend.map(n => n.netWorth),
          borderColor: '#0EA5E9',
          backgroundColor: '#0EA5E9',
          fill: true
        }]
      }, {
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => `Net Worth: ${this.app.formatCurrency(ctx.raw)}`
            }
          }
        }
      });
    } else if (nwCanvas) {
      nwCanvas.parentElement.innerHTML = '<div class="empty-state h-full flex items-center justify-center"><i data-lucide="trending-up" class="w-12 h-12"></i><p>No net worth data</p></div>';
      if (window.lucide) window.lucide.createIcons({ nodes: [nwCanvas.parentElement] });
    }
  }

  /**
   * Refresh view
   */
  refresh() {
    if (this.app.currentViewName === 'insights') {
      const insights = Data.getInsightsData(this.currentPeriod, this.app.getSettings().monthStart);
      this.render(this.app.elements.viewContainer, this.app.currentMonthKey, this.app.currentMemberFilter);
    }
  }

  /**
   * Refresh charts
   */
  refreshCharts() {
    const insights = Data.getInsightsData(this.currentPeriod, this.app.getSettings().monthStart);
    this._renderCharts(insights);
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