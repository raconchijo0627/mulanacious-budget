/**
 * Onboarding Component - Welcome flow and guided tour for first-time users
 */

import { Modal } from './modal.js';
import { Toast } from './toast.js';
import { Data } from '../data.js';

export const Onboarding = {
  /**
   * Onboarding steps configuration
   */
  steps: [
    {
      id: 'welcome',
      title: 'Welcome to Mulanacious Budget',
      content: `
        <div class="text-center space-y-4">
          <div class="w-20 h-20 mx-auto rounded-full bg-primary/10 flex items-center justify-center">
            <i data-lucide="wallet" class="w-10 h-10 text-primary"></i>
          </div>
          <p class="text-text-secondary">Track household income, spending, budgets, and savings goals. Account data syncs across devices; demo changes are temporary.</p>
          <div class="grid grid-cols-3 gap-3 text-sm pt-2">
            <div class="p-3 rounded-lg bg-surface-hover">
              <i data-lucide="shield" class="w-5 h-5 text-success mx-auto mb-1"></i>
              <p class="font-medium">Protected</p>
              <p class="text-xs text-text-secondary">Private profiles</p>
            </div>
            <div class="p-3 rounded-lg bg-surface-hover">
              <i data-lucide="users" class="w-5 h-5 text-primary mx-auto mb-1"></i>
              <p class="font-medium">Family</p>
              <p class="text-xs text-text-secondary">Shared budgets</p>
            </div>
            <div class="p-3 rounded-lg bg-surface-hover">
              <i data-lucide="trending-up" class="w-5 h-5 text-warning mx-auto mb-1"></i>
              <p class="font-medium">Insights</p>
              <p class="text-xs text-text-secondary">Clear summaries</p>
            </div>
          </div>
        </div>
      `,
      primaryBtn: 'Get Started',
      secondaryBtn: null,
      onPrimary: () => Onboarding.nextStep()
    },
    {
      id: 'currency',
      title: 'Choose Your Currency',
      content: `
        <div class="space-y-4">
          <p class="text-text-secondary text-center">Select your preferred currency for all amounts in the app.</p>
          <select id="onboarding-currency" class="w-full px-4 py-3 border border-border rounded-lg bg-surface text-text focus:ring-2 focus:ring-primary focus:border-transparent transition-all" aria-label="Select currency">
            <option value="USD">🇺🇸 USD — US Dollar ($)</option>
            <option value="PHP">🇵🇭 PHP — Philippine Peso (₱)</option>
            <option value="EUR">🇪🇺 EUR — Euro (€)</option>
            <option value="GBP">🇬🇧 GBP — British Pound (£)</option>
            <option value="CAD">🇨🇦 CAD — Canadian Dollar (C$)</option>
            <option value="AUD">🇦🇺 AUD — Australian Dollar (A$)</option>
            <option value="JPY">🇯🇵 JPY — Japanese Yen (¥)</option>
            <option value="CNY">🇨🇳 CNY — Chinese Yuan (¥)</option>
            <option value="INR">🇮🇳 INR — Indian Rupee (₹)</option>
            <option value="SGD">🇸🇬 SGD — Singapore Dollar (S$)</option>
          </select>
          <p class="text-xs text-text-secondary text-center">You can change this anytime in Settings</p>
        </div>
      `,
      primaryBtn: 'Continue',
      secondaryBtn: null,
      onPrimary: () => {
        const select = document.getElementById('onboarding-currency');
        if (select) {
          Data.updateSettings({ currency: select.value });
        }
        Onboarding.nextStep();
      }
    },
    {
      id: 'member',
      title: 'Set Up Your Profile',
      content: `
        <div class="space-y-4">
          <p class="text-text-secondary text-center">Add a name to label your transactions. You can create more profiles later.</p>
          <div class="space-y-3">
            <label for="onboarding-name" class="block text-sm font-medium text-text">Your Name</label>
            <input type="text" id="onboarding-name" placeholder="e.g., Alex" class="w-full px-4 py-3 border border-border rounded-lg bg-surface text-text focus:ring-2 focus:ring-primary focus:border-transparent transition-all" maxlength="30" aria-label="Your name">
          </div>
          <p class="text-xs text-text-secondary text-center">This will be your primary member profile</p>
        </div>
      `,
      primaryBtn: 'Continue',
      secondaryBtn: 'Skip',
      onPrimary: () => {
        const input = document.getElementById('onboarding-name');
        if (input && input.value.trim()) {
          const members = Data.getMembers();
          if (members.length > 0) {
            Data.updateMember(members[0].id, { name: input.value.trim() });
          }
        }
        Onboarding.nextStep();
      },
      onSecondary: () => Onboarding.nextStep()
    },
    {
      id: 'first-transaction',
      title: 'Add Your First Transaction',
      content: `
        <div class="space-y-4">
          <p class="text-text-secondary text-center">Let's add a quick transaction to get you started. You can always edit or delete it later.</p>
          <div class="grid grid-cols-2 gap-3">
            <button type="button" data-type="income" class="onboarding-txn-type p-4 rounded-lg border-2 border-border bg-surface hover:border-primary hover:bg-primary/5 transition-all flex flex-col items-center gap-2" aria-label="Add income transaction">
              <i data-lucide="arrow-down-circle" class="w-8 h-8 text-success"></i>
              <span class="font-medium text-text">Income</span>
              <span class="text-xs text-text-secondary">Salary, freelance, gifts</span>
            </button>
            <button type="button" data-type="expense" class="onboarding-txn-type p-4 rounded-lg border-2 border-border bg-surface hover:border-danger hover:bg-danger/5 transition-all flex flex-col items-center gap-2" aria-label="Add expense transaction">
              <i data-lucide="arrow-up-circle" class="w-8 h-8 text-danger"></i>
              <span class="font-medium text-text">Expense</span>
              <span class="text-xs text-text-secondary">Groceries, bills, shopping</span>
            </button>
          </div>
          <p class="text-xs text-text-secondary text-center">Click Income or Expense to add your first entry</p>
        </div>
      `,
      primaryBtn: null,
      secondaryBtn: 'Skip for Now',
      onSecondary: () => Onboarding.nextStep()
    },
    {
      id: 'complete',
      title: 'You\'re All Set! 🎉',
      content: `
        <div class="text-center space-y-4">
          <div class="w-20 h-20 mx-auto rounded-full bg-success/10 flex items-center justify-center">
            <i data-lucide="check-circle" class="w-10 h-10 text-success"></i>
          </div>
          <h3 class="text-lg font-semibold text-text">Welcome to your financial journey!</h3>
          <p class="text-text-secondary">Your budget tracker is ready. Here are some quick tips to get started:</p>
          <div class="space-y-2 text-left text-sm pt-2">
            <div class="flex items-start gap-3 p-3 rounded-lg bg-surface-hover">
              <i data-lucide="plus-circle" class="w-5 h-5 text-primary mt-0.5 flex-shrink-0"></i>
              <span>Open <strong>Transactions</strong> and choose <strong>Add Transaction</strong></span>
            </div>
            <div class="flex items-start gap-3 p-3 rounded-lg bg-surface-hover">
              <i data-lucide="target" class="w-5 h-5 text-warning mt-0.5 flex-shrink-0"></i>
              <span>Set budgets in the <strong>Budgets</strong> tab</span>
            </div>
            <div class="flex items-start gap-3 p-3 rounded-lg bg-surface-hover">
              <i data-lucide="flag" class="w-5 h-5 text-cta mt-0.5 flex-shrink-0"></i>
              <span>Create savings <strong>Goals</strong> for big plans</span>
            </div>
            <div class="flex items-start gap-3 p-3 rounded-lg bg-surface-hover">
              <i data-lucide="bar-chart-2" class="w-5 h-5 text-purple-500 mt-0.5 flex-shrink-0"></i>
              <span>View <strong>Insights</strong> for spending patterns</span>
            </div>
          </div>
          <p class="text-xs text-text-secondary pt-2">Open <strong>Settings</strong> anytime to change your currency, theme, or data preferences.</p>
        </div>
      `,
      primaryBtn: 'Start Tracking',
      secondaryBtn: null,
      onPrimary: () => Onboarding.complete()
    }
  ],

  currentStep: 0,
  modalId: 'onboarding-modal',

  /**
   * Initialize onboarding - check if needed and start
   */
  init() {
    const settings = Data.getSettings();
    if (!settings.onboardingComplete) {
      // Trigger immediately on blank start (no delay)
      this.start();
    }
  },

  /**
   * Start the onboarding flow
   */
  start() {
    this.currentStep = 0;
    this.showStep(0);
  },

  /**
   * Show a specific step
   */
  showStep(index) {
    if (index < 0 || index >= this.steps.length) return;

    this.currentStep = index;
    const step = this.steps[index];

    // Build modal content
    const content = `
      <div class="onboarding-step" data-step="${step.id}">
        <div class="flex items-center justify-between mb-6">
          <span class="text-sm text-text-secondary">Step ${index + 1} of ${this.steps.length}</span>
          <button class="onboarding-close p-2 rounded-lg hover:bg-surface-hover text-text-secondary transition-colors" aria-label="Close onboarding">
            <i data-lucide="x" class="w-5 h-5"></i>
          </button>
        </div>
        <h2 id="modal-title" class="text-2xl font-bold text-text mb-4">${step.title}</h2>
        <div class="onboarding-content">${step.content}</div>
        <div class="flex gap-3 justify-center mt-8 pt-4 border-t border-border">
          ${step.secondaryBtn ? `
            <button type="button" class="onboarding-secondary px-6 py-3 rounded-lg border border-border text-text-secondary hover:bg-surface-hover transition-colors font-medium">
              ${step.secondaryBtn}
            </button>
          ` : '<div class="w-24"></div>'}
          ${step.primaryBtn ? `
            <button type="button" class="onboarding-primary px-6 py-3 rounded-lg bg-primary text-white hover:bg-primary-hover transition-colors font-medium">
              ${step.primaryBtn}
            </button>
          ` : ''}
        </div>
        <div class="flex justify-center gap-1.5 mt-6" aria-label="Onboarding progress">
          ${this.steps.map((_, i) => `
            <button type="button" class="onboarding-dot w-2 h-2 rounded-full transition-all ${i === index ? 'bg-primary w-6' : 'bg-border hover:bg-muted'}" aria-label="Go to step ${i + 1}" data-step="${i}"></button>
          `).join('')}
        </div>
      </div>
    `;

    const modal = Modal.update(content) || Modal.open(content, {
      size: 'lg',
      closeOnBackdrop: false,
      closeOnEsc: false
    });
    this.bindStepEvents();

    const primaryBtn = modal.querySelector('.onboarding-primary');
    const secondaryBtn = modal.querySelector('.onboarding-secondary');
    const input = modal.querySelector('#onboarding-name');
    const select = modal.querySelector('#onboarding-currency');

    if (input) input.focus();
    else if (select) select.focus();
    else if (primaryBtn) primaryBtn.focus();
    else if (secondaryBtn) secondaryBtn.focus();
  },

  /**
   * Bind events for current step
   */
  bindStepEvents() {
    const step = this.steps[this.currentStep];

    // Primary button
    const primaryBtn = document.querySelector('.onboarding-primary');
    if (primaryBtn && step.onPrimary) {
      primaryBtn.onclick = step.onPrimary;
    }

    // Secondary button
    const secondaryBtn = document.querySelector('.onboarding-secondary');
    if (secondaryBtn && step.onSecondary) {
      secondaryBtn.onclick = step.onSecondary;
    }

    // Close button
    const closeBtn = document.querySelector('.onboarding-close');
    if (closeBtn) {
      closeBtn.onclick = () => this.handleCloseAttempt();
    }

    // Progress dots
    document.querySelectorAll('.onboarding-dot').forEach(dot => {
      dot.onclick = () => {
        const stepIndex = parseInt(dot.dataset.step, 10);
        if (stepIndex <= this.currentStep || stepIndex === this.currentStep + 1) {
          this.showStep(stepIndex);
        }
      };
    });

    // Transaction type buttons (step 3)
    document.querySelectorAll('.onboarding-txn-type').forEach(btn => {
      btn.onclick = () => this.handleFirstTransaction(btn.dataset.type);
    });

    // Enter key on name input
    const nameInput = document.getElementById('onboarding-name');
    if (nameInput) {
      nameInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          const primaryBtn = document.querySelector('.onboarding-primary');
          if (primaryBtn) primaryBtn.click();
        }
      });
    }
  },

  /**
   * Handle close attempt during onboarding
   */
  handleCloseAttempt() {
    if (this.currentStep === this.steps.length - 1) {
      this.complete();
    } else {
      Toast.warning('Complete the setup or click "Skip" to continue later');
    }
  },

  /**
   * Handle first transaction selection
   */
  handleFirstTransaction(type) {
    const app = window.App;
    if (!app) {
      Toast.error('Unable to open the transaction form');
      return;
    }

    this.complete();
    app.Router.go('transactions');
    setTimeout(() => app.showAddTransactionModal(type), 250);
  },

  /**
   * Go to next step
   */
  nextStep() {
    if (this.currentStep < this.steps.length - 1) {
      this.showStep(this.currentStep + 1);
    } else {
      this.complete();
    }
  },

  /**
   * Complete onboarding
   */
  complete() {
    Data.updateSettings({ onboardingComplete: true });
    Modal.close();
    Toast.success('Welcome! Your budget tracker is ready to use.');
  },

  /**
   * Reset onboarding (for testing or from settings)
   */
  reset() {
    Data.updateSettings({ onboardingComplete: false });
    this.start();
  },

  /**
   * Show a specific help tip
   */
  showTip(tipId) {
    const tips = {
      addTransaction: {
        title: 'Adding Transactions',
        content: 'Click the <strong>+</strong> button in the header or Transactions tab to log income or expenses. Categorize each entry for better insights.'
      },
      setBudget: {
        title: 'Setting Budgets',
        content: 'Go to the <strong>Budgets</strong> tab and click "Add Budget" to set monthly limits for categories. Track your spending vs. budget visually.'
      },
      createGoal: {
        title: 'Creating Goals',
        content: 'Use the <strong>Goals</strong> tab to set savings targets with deadlines. Track progress automatically as you add income transactions.'
      },
      insights: {
        title: 'Understanding Insights',
        content: 'The <strong>Insights</strong> tab shows spending patterns, category breakdowns, and trends over time. Use it to find savings opportunities.'
      }
    };

    const tip = tips[tipId];
    if (!tip) return;

    const modal = Modal.open(`
      <div class="modal-header">
        <h2 id="modal-title" class="modal-title">${tip.title}</h2>
        <button type="button" class="modal-close" aria-label="Close" data-modal-close>
          <i data-lucide="x" class="w-5 h-5"></i>
        </button>
      </div>
      <div class="modal-body">
        <p class="text-text-secondary">${tip.content}</p>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-secondary" data-modal-close>Close</button>
      </div>
    `, { size: 'md' });
    modal.querySelectorAll('[data-modal-close]').forEach(button => {
      button.addEventListener('click', () => Modal.close());
    });
  }
};

// Auto-initialize when DOM is ready
if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', () => {
    // Onboarding will be initialized by app.js after Data is ready
  });
}