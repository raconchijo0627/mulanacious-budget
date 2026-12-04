/**
 * Goals View - Savings goals with progress rings
 */

import { fmt, dom, dateUtils } from '../utils.js';
import { Modal } from '../components/modal.js';
import { Toast } from '../components/toast.js';
import { Data } from '../data.js';

export class GoalsView {
  constructor(app) {
    this.app = app;
  }

  /**
   * Render goals view
   * @param {HTMLElement} container - Container element
   * @param {string} monthKey - Current month key
   * @param {string|null} memberFilter - Member filter
   */
  render(container, monthKey, memberFilter) {
    let goals = Data.getGoals();

    // Apply member filter
    if (memberFilter) {
      goals = goals.filter(g => g.memberId === memberFilter);
    }

    container.innerHTML = this._getHTML(goals);
    this._bindEvents(container);
  }

  /**
   * Generate goals HTML
   * @private
   */
  _getHTML(goals) {
    const members = Data.getMembers();
    const activeGoals = goals.filter(g => g.current < g.target);
    const completedGoals = goals.filter(g => g.current >= g.target);

    return `
      <div class="space-y-6" data-view="goals">
        <!-- Header -->
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 class="text-2xl font-black text-slate-900 dark:text-slate-100">Savings Goals</h1>
            <p class="text-slate-500 dark:text-slate-400 mt-1">${activeGoals.length} active • ${completedGoals.length} completed</p>
          </div>
          <button class="btn btn-primary" data-action="add-goal">
            <i data-lucide="plus" class="w-4 h-4"></i>
            <span>New Goal</span>
          </button>
        </div>

        <!-- Active Goals -->
        <section aria-labelledby="active-goals-title">
          <h2 id="active-goals-title" class="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">Active Goals</h2>
          ${activeGoals.length > 0 ? `
            <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" id="active-goals">
              ${activeGoals.map(goal => this._renderGoalCard(goal)).join('')}
            </div>
          ` : `
            <div class="card p-12 text-center empty-state">
              <i data-lucide="flag" class="w-16 h-16 mx-auto mb-4 opacity-30"></i>
              <h3 class="text-lg font-medium text-slate-500">No active goals</h3>
              <p class="mt-2 text-slate-400">Create a savings goal to start tracking your progress</p>
              <button class="btn btn-primary mt-4" data-action="add-goal">
                <i data-lucide="plus" class="w-4 h-4"></i>
                Create Your First Goal
              </button>
            </div>
          `}
        </section>

        <!-- Completed Goals -->
        ${completedGoals.length > 0 ? `
          <section aria-labelledby="completed-goals-title" class="mt-8">
            <h2 id="completed-goals-title" class="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">Completed Goals</h2>
            <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" id="completed-goals">
              ${completedGoals.map(goal => this._renderGoalCard(goal, true)).join('')}
            </div>
          </section>
        ` : ''}
      </div>
    `;
  }

  /**
   * Render a single goal card
   * @private
   */
  _renderGoalCard(goal, completed = false) {
    const member = Data.getMember(goal.memberId);
    const percent = fmt.percent(goal.current, goal.target);
    const remaining = Math.max(0, goal.target - goal.current);
    const deadline = new Date(goal.deadline);
    const now = new Date();
    const daysLeft = Math.ceil((deadline - now) / (1000 * 60 * 60 * 24));
    const monthsLeft = Math.max(1, Math.ceil(daysLeft / 30));
    const monthlyNeeded = remaining / monthsLeft;
    const isOverdue = daysLeft < 0 && !completed;

    const ringColor = completed ? 'green' : percent >= 75 ? 'amber' : percent >= 50 ? 'blue' : 'blue';
    const ringStroke = completed ? '#22C55E' : percent >= 75 ? '#F59E0B' : '#0EA5E9';

    return `
      <article class="goal-card ${completed ? 'opacity-75' : ''}" data-goal-id="${goal.id}">
        <div class="goal-header">
          <h3 class="goal-name">${goal.name}</h3>
          <div class="flex items-center gap-2">
            <span class="badge ${completed ? 'badge-income' : 'badge-expense'}">${percent}%</span>
            ${completed ? '<span class="badge badge-income">Complete</span>' : ''}
          </div>
        </div>

        <svg class="goal-progress-ring" viewBox="0 0 80 80" aria-label="Progress: ${percent}%" role="img">
          <circle class="progress-ring-bg" cx="40" cy="40" r="36"></circle>
          <circle class="progress-ring-fill ${ringColor}"
            cx="40" cy="40" r="36"
            stroke="${ringStroke}"
            stroke-dasharray="${2 * Math.PI * 36}"
            stroke-dashoffset="${2 * Math.PI * 36 * (1 - Math.min(100, percent) / 100)}"
          ></circle>
          ${completed ? `
            <text x="40" y="44" text-anchor="middle" fill="#22C55E" font-size="16" font-weight="bold" font-family="Outfit">✓</text>
          ` : ''}
        </svg>

        <div class="goal-details">
          <div>
            <p class="goal-detail-label">Saved</p>
            <p class="goal-detail-value text-green-600">${this.app.formatCurrency(goal.current)}</p>
          </div>
          <div>
            <p class="goal-detail-label">Target</p>
            <p class="goal-detail-value">${this.app.formatCurrency(goal.target)}</p>
          </div>
          <div>
            <p class="goal-detail-label">Remaining</p>
            <p class="goal-detail-value ${remaining > 0 ? 'text-red-600' : 'text-green-600'}">${this.app.formatCurrency(remaining)}</p>
          </div>
          <div>
            <p class="goal-detail-label">Deadline</p>
            <p class="goal-detail-value ${isOverdue ? 'text-red-600' : ''}">${fmt.date(goal.deadline, { month: 'short', day: 'numeric', year: 'numeric' })} ${isOverdue ? '(Overdue)' : ''}</p>
          </div>
        </div>

        ${!completed ? `
          <p class="goal-projected">
            ${daysLeft > 0
              ? `Need <strong>${this.app.formatCurrency(monthlyNeeded)}/month</strong> (${daysLeft} days left)`
              : `<span class="text-red-600">Deadline passed</span>`
            }
          </p>
          <div class="flex gap-2 pt-4 border-t border-slate-200">
            <button class="btn btn-primary btn-sm flex-1" data-action="add-progress" data-goal-id="${goal.id}">
              <i data-lucide="plus" class="w-3 h-3"></i>
              Add Progress
            </button>
            <button class="btn btn-secondary btn-sm" data-action="edit-goal" data-goal-id="${goal.id}" aria-label="Edit goal">
              <i data-lucide="edit-2" class="w-4 h-4"></i>
            </button>
            <button class="btn btn-ghost btn-sm text-red-500" data-action="delete-goal" data-goal-id="${goal.id}" aria-label="Delete goal">
              <i data-lucide="trash-2" class="w-4 h-4"></i>
            </button>
          </div>
        ` : `
          <p class="goal-projected text-green-600">
            <i data-lucide="check-circle" class="w-4 h-4 inline"></i> Goal achieved on ${fmt.date(new Date().toISOString().split('T')[0])}!
          </p>
        `}
        ${member ? `<p class="text-xs text-slate-400 mt-2">Owner: ${member.name}</p>` : ''}
      </article>
    `;
  }

  /**
   * Bind event listeners
   * @private
   */
  _bindEvents(container) {
    // Add goal
    container.querySelectorAll('[data-action="add-goal"]').forEach(btn => {
      btn.addEventListener('click', () => this.openAddModal());
    });

    // Add progress
    container.querySelectorAll('[data-action="add-progress"]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const goalId = e.currentTarget.dataset.goalId;
        this.openProgressModal(goalId);
      });
    });

    // Edit goal
    container.querySelectorAll('[data-action="edit-goal"]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const goalId = e.currentTarget.dataset.goalId;
        this.openEditModal(goalId);
      });
    });

    // Delete goal
    container.querySelectorAll('[data-action="delete-goal"]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const goalId = e.currentTarget.dataset.goalId;
        this.deleteGoal(goalId);
      });
    });

    // Re-initialize Lucide icons
    if (window.lucide) {
      window.lucide.createIcons({ nodes: [container] });
    }
  }

  /**
   * Open add goal modal
   */
  openAddModal() {
    this._openGoalModal(null);
  }

  /**
   * Open edit goal modal
   * @param {string} id - Goal ID
   */
  openEditModal(id) {
    this._openGoalModal(id);
  }

  /**
   * Open goal modal (add or edit)
   * @private
   */
  _openGoalModal(editId) {
    const isEdit = !!editId;
    const goal = editId ? Data.getGoal(editId) : null;
    const members = Data.getMembers();
    const settings = this.app.getSettings();

    const defaultName = goal?.name || '';
    const defaultTarget = goal?.target || '';
    const defaultCurrent = goal?.current !== undefined ? goal.current : 0;
    const defaultDeadline = goal?.deadline || new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    const defaultMember = goal?.memberId || members.find(m => m.isPrimary)?.id || members[0]?.id;

    const html = `
      <form id="goal-form" novalidate>
        <div class="modal-header">
          <h2 id="modal-title" class="modal-title">${isEdit ? 'Edit Goal' : 'Create Savings Goal'}</h2>
          <button class="modal-close" aria-label="Close" data-modal-close>
            <i data-lucide="x" class="w-5 h-5"></i>
          </button>
        </div>
        <div class="modal-body space-y-4">
          <div>
            <label for="goal-name" class="form-label">Goal Name</label>
            <input type="text" id="goal-name" name="name" class="form-input" value="${defaultName}" required placeholder="e.g., Emergency Fund" maxlength="50" aria-label="Goal name">
          </div>

          <div class="grid grid-cols-2 gap-4">
            <div>
              <label for="goal-target" class="form-label">Target Amount</label>
              <div class="relative">
                <span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">${settings.currency === 'USD' ? '$' : settings.currency}</span>
                <input type="number" id="goal-target" name="target" class="form-input pl-7" step="1" min="1" value="${defaultTarget}" required aria-label="Target amount" placeholder="10000">
              </div>
            </div>
            <div>
              <label for="goal-current" class="form-label">Current Amount</label>
              <div class="relative">
                <span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">${settings.currency === 'USD' ? '$' : settings.currency}</span>
                <input type="number" id="goal-current" name="current" class="form-input pl-7" step="1" min="0" value="${defaultCurrent}" aria-label="Current amount" placeholder="0">
              </div>
            </div>
          </div>

          <div>
            <label for="goal-deadline" class="form-label">Deadline</label>
            <input type="date" id="goal-deadline" name="deadline" class="form-input" value="${defaultDeadline}" required min="${new Date().toISOString().split('T')[0]}" aria-label="Goal deadline">
          </div>

          <div>
            <label for="goal-member" class="form-label">Owner</label>
            <select id="goal-member" name="memberId" class="form-input" required aria-label="Goal owner">
              ${members.map(m => `<option value="${m.id}" ${defaultMember === m.id ? 'selected' : ''}>${m.name}${m.isPrimary ? ' (You)' : ''}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" data-modal-cancel>Cancel</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Save Changes' : 'Create Goal'}</button>
        </div>
      </form>
    `;

    const modal = Modal.open(html, { size: 'md' });
    if (window.lucide) window.lucide.createIcons({ nodes: [modal] });

    const form = modal.querySelector('#goal-form');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      this._saveGoal(form, editId);
    });

    modal.querySelector('[data-modal-cancel]')?.addEventListener('click', () => Modal.close());
    modal.querySelector('[data-modal-close]')?.addEventListener('click', () => Modal.close());

    setTimeout(() => modal.querySelector('#goal-name')?.focus(), 100);
  }

  /**
   * Save goal from modal form
   * @private
   */
  _saveGoal(form, editId) {
    const formData = new FormData(form);
    const goalData = {
      name: formData.get('name'),
      target: parseFloat(formData.get('target')),
      current: parseFloat(formData.get('current')) || 0,
      deadline: formData.get('deadline'),
      memberId: formData.get('memberId')
    };

    // Validate
    if (goalData.current > goalData.target) {
      Toast.error('Current amount cannot exceed target');
      return;
    }

    try {
      if (editId) {
        Data.updateGoal(editId, goalData);
        Toast.success('Goal updated');
      } else {
        Data.addGoal(goalData);
        Toast.success('Goal created');
      }
      Modal.close();
      this.refresh();
    } catch (e) {
      console.error('Save failed:', e);
      Toast.error('Failed to save goal');
    }
  }

  /**
   * Open add progress modal
   * @param {string} goalId - Goal ID
   */
  openProgressModal(goalId) {
    const goal = Data.getGoal(goalId);
    if (!goal) return;

    const remaining = goal.target - goal.current;
    const settings = this.app.getSettings();

    const html = `
      <form id="progress-form" novalidate>
        <div class="modal-header">
          <h2 id="modal-title" class="modal-title">Add Progress</h2>
          <button class="modal-close" aria-label="Close" data-modal-close>
            <i data-lucide="x" class="w-5 h-5"></i>
          </button>
        </div>
        <div class="modal-body space-y-4">
          <div class="p-3 bg-slate-50 rounded-lg">
            <p class="text-sm text-slate-600">Goal: <strong>${goal.name}</strong></p>
            <p class="text-sm text-slate-600">Current: <strong class="text-green-600">${this.app.formatCurrency(goal.current)}</strong> / ${this.app.formatCurrency(goal.target)}</p>
            <p class="text-sm text-slate-600">Remaining: <strong class="text-red-600">${this.app.formatCurrency(remaining)}</strong></p>
          </div>

          <div>
            <label for="progress-amount" class="form-label">Amount to Add</label>
            <div class="relative">
              <span class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">${settings.currency === 'USD' ? '$' : settings.currency}</span>
              <input type="number" id="progress-amount" name="amount" class="form-input pl-7" step="1" min="1" max="${remaining}" value="${remaining}" required aria-label="Progress amount" placeholder="0">
            </div>
            <p class="text-xs text-slate-500 mt-1">Max: ${this.app.formatCurrency(remaining)}</p>
          </div>

          <div>
            <label for="progress-date" class="form-label">Date</label>
            <input type="date" id="progress-date" name="date" class="form-input" value="${new Date().toISOString().split('T')[0]}" required max="${new Date().toISOString().split('T')[0]}" aria-label="Progress date">
          </div>

          <div>
            <label for="progress-note" class="form-label">Note (optional)</label>
            <textarea id="progress-note" name="note" class="form-textarea" rows="2" placeholder="e.g., Bonus, tax refund, side hustle..."></textarea>
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" data-modal-cancel>Cancel</button>
          <button type="submit" class="btn btn-primary">Add Progress</button>
        </div>
      </form>
    `;

    const modal = Modal.open(html, { size: 'md' });
    if (window.lucide) window.lucide.createIcons({ nodes: [modal] });

    const form = modal.querySelector('#progress-form');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const formData = new FormData(form);
      const amount = parseFloat(formData.get('amount'));

      Data.addGoalProgress(goalId, amount);
      Toast.success(`Added ${this.app.formatCurrency(amount)} to ${goal.name}`);

      // If goal completed, show celebration
      const updatedGoal = Data.getGoal(goalId);
      if (updatedGoal.current >= updatedGoal.target) {
        setTimeout(() => {
          Toast.success(`🎉 Goal "${goal.name}" completed!`, { duration: 6000 });
        }, 500);
      }

      Modal.close();
      this.refresh();
    });

    modal.querySelector('[data-modal-cancel]')?.addEventListener('click', () => Modal.close());
    modal.querySelector('[data-modal-close]')?.addEventListener('click', () => Modal.close());

    setTimeout(() => {
      const input = modal.querySelector('#progress-amount');
      input?.focus();
      input?.select();
    }, 100);
  }

  /**
   * Delete goal
   * @param {string} id - Goal ID
   */
  async deleteGoal(id) {
    const goal = Data.getGoal(id);
    if (!goal) return;

    const confirmed = await Modal.confirm(
      `Delete "${goal.name}"? This cannot be undone.`,
      {
        title: 'Delete Goal',
        confirmText: 'Delete',
        cancelText: 'Cancel',
        type: 'danger'
      }
    );

    if (confirmed) {
      Data.deleteGoal(id);
      Toast.success('Goal deleted');
      this.refresh();
    }
  }

  /**
   * Refresh view
   */
  refresh() {
    if (this.app.currentViewName === 'goals') {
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