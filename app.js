/**
 * Family Budget Tracker - Main Application Orchestrator
 * Coordinates Router, Data, Views, Components
 */

import { Data } from './data.js';
import { Router } from './router.js';
import { Modal } from './components/modal.js';
import { Toast } from './components/toast.js';
import { Charts } from './components/charts.js';
import { fmt, dom } from './utils.js';

// Import all views
import { DashboardView } from './views/dashboard.js';
import { TransactionsView } from './views/transactions.js';
import { BudgetsView } from './views/budgets.js';
import { GoalsView } from './views/goals.js';
import { InsightsView } from './views/insights.js';
import { CategoriesView } from './views/categories.js';
import { SettingsView } from './views/settings.js';

/**
 * Main App Module
 */
const App = {
  /** Current view instance */
  currentView: null,

  /** Current view name */
  currentViewName: 'dashboard',

  /** Current month key (YYYY-MM) */
  currentMonthKey: fmt.monthKey(),

  /** Current family member filter (null = all) */
  currentMemberFilter: null,

  /** View instances */
  views: {},

  /** DOM elements */
  elements: {},

  /** Data module reference */
  Data,

  /**
   * Initialize the application
   */
  async init() {
    // Initialize components
    Toast.init();
    Charts.init();
    Modal.init();

    // Cache DOM elements
    this._cacheElements();

    // Initialize views
    this._initViews();

    // Set up router
    Router.init((viewName) => this._onRouteChange(viewName));

    // Set up event listeners
    this._setupEventListeners();

    // Apply theme
    this._applyTheme();

    // Initialize Lucide icons
    if (window.lucide) {
      window.lucide.createIcons();
    }

    // Check storage quota
    this._checkStorageQuota();

    console.log('Family Budget Tracker initialized');
  },

  /**
   * Cache frequently used DOM elements
   * @private
   */
  _cacheElements() {
    this.elements = {
      viewContainer: document.getElementById('view-container'),
      sidebar: document.getElementById('sidebar'),
      mobileMenuBtn: document.getElementById('mobile-menu-btn'),
      mobileNav: document.getElementById('mobile-nav'),
      navLinks: document.querySelectorAll('[data-view]'),
      tabItems: document.querySelectorAll('.tab-item')
    };
  },

  /**
   * Initialize all view instances
   * @private
   */
  _initViews() {
    this.views = {
      dashboard: new DashboardView(this),
      transactions: new TransactionsView(this),
      budgets: new BudgetsView(this),
      goals: new GoalsView(this),
      insights: new InsightsView(this),
      categories: new CategoriesView(this),
      settings: new SettingsView(this)
    };
  },

  /**
   * Set up global event listeners
   * @private
   */
  _setupEventListeners() {
    // Mobile menu toggle
    this.elements.mobileMenuBtn?.addEventListener('click', () => this._toggleMobileMenu());

    // Close mobile nav when clicking a link
    this.elements.mobileNav?.querySelectorAll('[data-view]').forEach(link => {
      link.addEventListener('click', () => this._closeMobileMenu());
    });

    // Theme change listener
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
      if (Data.getSettings().theme === 'system') {
        this._applyTheme();
      }
    });

    // Storage events (for multi-tab sync)
    window.addEventListener('storage', (e) => {
      if (e.key === 'app-family-budget:v1') {
        this._handleStorageChange();
      }
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => this._handleKeyboardShortcuts(e));

    // Window resize for charts
    let resizeTimeout;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimeout);
      resizeTimeout = setTimeout(() => Charts.resizeAll(), 100);
    });
  },

  /**
   * Handle route changes
   * @private
   */
  _onRouteChange(viewName) {
    this.currentViewName = viewName;

    // Update active nav states
    this._updateNavigation(viewName);

    // Close mobile menu
    this._closeMobileMenu();

    // Destroy current view
    if (this.currentView && typeof this.currentView.destroy === 'function') {
      this.currentView.destroy();
    }

    // Render new view
    const view = this.views[viewName];
    if (view) {
      this.currentView = view;
      this.elements.viewContainer.innerHTML = '';
      view.render(this.elements.viewContainer, this.currentMonthKey, this.currentMemberFilter);
    }

    // Scroll to top
    window.scrollTo(0, 0);

    // Update page title
    this._updatePageTitle(viewName);
  },

  /**
   * Update navigation active states
   * @private
   */
  _updateNavigation(viewName) {
    // Desktop sidebar
    this.elements.navLinks.forEach(link => {
      const isActive = link.dataset.view === viewName;
      link.classList.toggle('active', isActive);
      link.setAttribute('aria-current', isActive ? 'page' : 'false');
    });

    // Mobile bottom tabs
    this.elements.tabItems.forEach(tab => {
      const isActive = tab.dataset.view === viewName;
      tab.classList.toggle('active', isActive);
      tab.setAttribute('aria-current', isActive ? 'page' : 'false');
    });
  },

  /**
   * Update page title based on view
   * @private
   */
  _updatePageTitle(viewName) {
    const titles = {
      dashboard: 'Dashboard',
      transactions: 'Transactions',
      budgets: 'Budgets',
      goals: 'Savings Goals',
      insights: 'Insights',
      categories: 'Categories',
      settings: 'Settings'
    };
    document.title = `${titles[viewName] || 'Family Budget Tracker'} | Family Budget`;
  },

  /**
   * Toggle mobile menu drawer
   * @private
   */
  _toggleMobileMenu() {
    if (!this.elements.mobileNav || !this.elements.mobileMenuBtn) return;
    const isOpen = this.elements.mobileNav.classList.toggle('hidden');
    this.elements.mobileMenuBtn.setAttribute('aria-expanded', !isOpen);
    const icon = this.elements.mobileMenuBtn.querySelector('i');
    if (icon) icon.dataset.lucide = isOpen ? 'menu' : 'x';
    if (window.lucide) window.lucide.createIcons();
  },

  /**
   * Close mobile menu drawer
   * @private
   */
  _closeMobileMenu() {
    if (!this.elements.mobileNav || !this.elements.mobileMenuBtn) return;
    this.elements.mobileNav.classList.add('hidden');
    this.elements.mobileMenuBtn.setAttribute('aria-expanded', 'false');
    const icon = this.elements.mobileMenuBtn.querySelector('i');
    if (icon) icon.dataset.lucide = 'menu';
    if (window.lucide) window.lucide.createIcons();
  },

  /**
   * Apply theme based on settings
   * @private
   */
  _applyTheme() {
    const settings = Data.getSettings();
    const root = document.documentElement;

    if (settings.theme === 'dark') {
      root.setAttribute('data-theme', 'dark');
    } else if (settings.theme === 'light') {
      root.setAttribute('data-theme', 'light');
    } else {
      root.removeAttribute('data-theme');
    }

    // Re-initialize charts with new colors
    if (this.currentView && typeof this.currentView.refreshCharts === 'function') {
      this.currentView.refreshCharts();
    }
  },

  /**
   * Handle storage changes from other tabs
   * @private
   */
  _handleStorageChange() {
    // Reload current view data
    if (this.currentView && typeof this.currentView.refresh === 'function') {
      this.currentView.refresh();
    }
    Toast.info('Data updated from another tab');
  },

  /**
   * Check storage quota and warn if needed
   * @private
   */
  _checkStorageQuota() {
    const info = Data.getStorageInfo();
    if (info.percent >= 80) {
      Toast.warning(`Storage ${info.percent}% full. Consider exporting and clearing old data.`, {
        duration: 8000,
        actionText: 'Export',
        onAction: () => this.exportData()
      });
    }
  },

  /**
   * Handle keyboard shortcuts
   * @private
   */
  _handleKeyboardShortcuts(e) {
    // Ctrl/Cmd + K: Quick add transaction
    if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
      e.preventDefault();
      if (this.currentViewName !== 'transactions') {
        Router.go('transactions');
      }
      // View will handle opening add modal
      setTimeout(() => {
        if (this.currentView && typeof this.currentView.openAddModal === 'function') {
          this.currentView.openAddModal();
        }
      }, 100);
    }

    // Escape: Close modals
    if (e.key === 'Escape') {
      Modal.close();
    }

    // Number keys 1-7: Quick navigation (when not in input)
    if (e.key >= '1' && e.key <= '7' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) {
      const views = ['dashboard', 'transactions', 'budgets', 'goals', 'insights', 'categories', 'settings'];
      const index = parseInt(e.key) - 1;
      if (views[index]) {
        Router.go(views[index]);
      }
    }
  },

  /**
   * Navigate to a specific month
   * @param {string} monthKey - YYYY-MM format
   */
  setMonth(monthKey) {
    this.currentMonthKey = monthKey;
    this._refreshCurrentView();
  },

  /**
   * Navigate to next month
   */
  nextMonth() {
    const date = fmt.parseMonthKey(this.currentMonthKey);
    date.setMonth(date.getMonth() + 1);
    this.setMonth(fmt.monthKey(date));
  },

  /**
   * Navigate to previous month
   */
  prevMonth() {
    const date = fmt.parseMonthKey(this.currentMonthKey);
    date.setMonth(date.getMonth() - 1);
    this.setMonth(fmt.monthKey(date));
  },

  /**
   * Set member filter
   * @param {string|null} memberId - Member ID or null for all
   */
  setMemberFilter(memberId) {
    this.currentMemberFilter = memberId;
    this._refreshCurrentView();
  },

  /**
   * Refresh current view
   * @private
   */
  _refreshCurrentView() {
    if (this.currentView && typeof this.currentView.refresh === 'function') {
      this.currentView.refresh();
    }
  },

  /**
   * Show add transaction modal
   */
  showAddTransactionModal() {
    if (this.currentView && typeof this.currentView.openAddModal === 'function') {
      this.currentView.openAddModal();
    } else {
      Router.go('transactions');
      setTimeout(() => {
        if (this.currentView && typeof this.currentView.openAddModal === 'function') {
          this.currentView.openAddModal();
        }
      }, 100);
    }
  },

  /**
   * Export all data as JSON file
   */
  exportData() {
    try {
      const json = Data.export();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `family-budget-${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
      Toast.success('Data exported successfully');
    } catch (e) {
      console.error('Export failed:', e);
      Toast.error('Failed to export data');
    }
  },

  /**
   * Import data from JSON file
   * @param {File} file - JSON file
   */
  async importData(file) {
    try {
      const text = await file.text();
      const success = Data.import(text);
      if (success) {
        Toast.success('Data imported successfully');
        // Reload all views
        this._initViews();
        this._onRouteChange(this.currentViewName);
      } else {
        Toast.error('Failed to import data - invalid format');
      }
    } catch (e) {
      console.error('Import failed:', e);
      Toast.error('Failed to import data');
    }
  },

  /**
   * Reset all data to defaults
   */
  async resetData() {
    const confirmed = await Modal.confirm(
      'This will delete all your transactions, budgets, goals, and settings. This cannot be undone.',
      {
        title: 'Reset All Data',
        confirmText: 'Reset Everything',
        cancelText: 'Cancel',
        type: 'danger'
      }
    );

    if (confirmed) {
      Data.reset();
      Toast.success('Data reset to defaults');
      this._initViews();
      this._onRouteChange(this.currentViewName);
    }
  },

  /**
   * Get formatted currency for display
   * @param {number} amount - Amount
   * @returns {string} Formatted currency
   */
  formatCurrency(amount) {
    return fmt.currency(amount, Data.getSettings().currency);
  },

  /**
   * Get current settings
   * @returns {object} Settings
   */
  getSettings() {
    return Data.getSettings();
  },

  /**
   * Get current month key
   * @returns {string} Month key
   */
  getCurrentMonthKey() {
    return this.currentMonthKey;
  },

  /**
   * Get current member filter
   * @returns {string|null} Member ID
   */
  getCurrentMemberFilter() {
    return this.currentMemberFilter;
  },

  /**
   * Get member by ID
   * @param {string} id - Member ID
   * @returns {object|null} Member
   */
  getMember(id) {
    return Data.getMember(id);
  },

  /**
   * Get all members
   * @returns {array} Members
   */
  getMembers() {
    return Data.getMembers();
  },

  /**
   * Get categories
   * @returns {array} Categories
   */
  getCategories() {
    return Data.getCategories();
  },

  /**
   * Get categories by type
   * @param {string} type - 'income' or 'expense'
   * @returns {array} Categories
   */
  getCategoriesByType(type) {
    return Data.getCategoriesByType(type);
  }
};

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  App.init();
});

// Make App available globally for debugging and inline handlers
window.App = App;

// Export for modules
export default App;