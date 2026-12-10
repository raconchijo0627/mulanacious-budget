/**
 * Family Budget Tracker - Main Application Orchestrator
 * Coordinates Router, Data, Views, Components
 */

import { Data } from './data.js';
import { apiRequest } from './api-client.js';
import { Router } from './router.js';
import { Modal } from './components/modal.js';
import { Toast } from './components/toast.js';
import { Charts } from './components/charts.js';
import { Onboarding } from './components/onboarding.js';
import { renderProfileChooser } from './components/profile-chooser.js';
import { fmt, dom, dateUtils } from './utils.js';

// Import all views
import { DashboardView } from './views/dashboard.js';
import { TransactionsView } from './views/transactions.js';
import { BudgetsView } from './views/budgets.js';
import { GoalsView } from './views/goals.js';
import { InsightsView } from './views/insights.js';
import { CategoriesView } from './views/categories.js';
import { SettingsView } from './views/settings.js';
import { applyTheme, getThemePreference, setThemePreference } from './theme.js';

const PROFILE_IDLE_TIMEOUT_MS = 15 * 60 * 1000;
const PROFILE_HEARTBEAT_MS = 5 * 60 * 1000;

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
  isDemo: false,
  workspaceStarted: false,
  profiles: [],
  currentProfile: null,
  currentRole: null,
  households: [],
  householdMembers: [],
  pendingInvites: [],
  profileIdleTimer: null,
  profileHeartbeatTimer: null,
  profileLastActivityAt: 0,
  profileActivityHandler: null,
  profileVisibilityHandler: null,
  profileLockHandling: false,

  /** Data module reference */
  Data,

  /** Router module reference */
  Router,

  /**
   * Initialize the application
   */
  async init() {
    Toast.init();
    Charts.init();
    Modal.init();
    this._cacheElements();
    this._setupThemeControls();
    window.addEventListener('mulanacious:profile-lock-required', () => {
      if (this.workspaceStarted) void this._showLockedProfileChooser();
    });

    this.isDemo = new URLSearchParams(location.search).get('demo') === '1';
    if (this.isDemo) {
      Data.startDemo();
      await this._startWorkspace();
      return;
    }

    try {
      const session = await apiRequest('auth/session');
      if (!session.authenticated) {
        location.replace('account.html');
        return;
      }
      if (!session.setupComplete) {
        this._showAccountSetup(session);
        return;
      }
      if (session.needsProfileSelection) {
        const { profiles } = await apiRequest('profiles');
        this._showProfileChooser(profiles);
        return;
      }
      const { snapshot } = await apiRequest('data');
      Data.startAccount(snapshot, session.currentProfileId);
      await this._startWorkspace();
    } catch (error) {
      if (error.code === 'CONTEXT_REQUIRED') {
        await this._showLockedProfileChooser();
        return;
      }
      this._showStartupError(error);
    }
  },

  /**
   * Cache frequently used DOM elements
   * @private
   */
  _cacheElements() {
    this.elements = {
      viewContainer: document.getElementById('view-container'),
      appContext: document.getElementById('app-context'),
      main: document.getElementById('main'),
      sidebar: document.getElementById('sidebar'),
      mobileMenuBtn: document.getElementById('mobile-menu-btn'),
      mobileHeader: document.getElementById('mobile-header'),
      mobileNav: document.getElementById('mobile-nav'),
      mobileFooter: document.getElementById('mobile-footer'),
      navLinks: document.querySelectorAll('[data-view]'),
      tabItems: document.querySelectorAll('.tab-item')
    };
  },

  async _startWorkspace() {
    this._showWorkspaceChrome();
    if (this.isDemo) this._renderDemoControls();
    else await this._loadAccountControls();
    const settings = Data.getSettings();
    this.currentMonthKey = dateUtils.monthKeyForToday(settings.timezone || 'Asia/Manila', settings.monthStart || 1);
    this._initViews();
    if (!this.workspaceStarted) {
      Router.init((viewName) => this._onRouteChange(viewName));
      this._setupEventListeners();
      this.workspaceStarted = true;
    } else {
      this._onRouteChange(this.currentViewName);
    }
    this._applyTheme();
    if (window.lucide) window.lucide.createIcons();
    if (Data.mode !== 'account') Onboarding.init();
    this._startProfileIdleTimer();
    document.title = 'Mulanacious Budget';
  },

  _showProfileChooser(profiles) {
    this._stopProfileIdleTimer();
    this._hideWorkspaceChrome();
    renderProfileChooser(this.elements.viewContainer, profiles, async () => {
      try {
        const session = await apiRequest('auth/session');
        const { snapshot } = await apiRequest('data');
        Data.startAccount(snapshot, session.currentProfileId);
        this.isDemo = false;
        await this._startWorkspace();
      } catch (error) {
        this._showStartupError(error);
        throw error;
      }
    });
    applyTheme(getThemePreference());
    if (window.lucide) window.lucide.createIcons();
  },

  async _showLockedProfileChooser() {
    if (this.isDemo || this.profileLockHandling) return;
    this.profileLockHandling = true;
    this._stopProfileIdleTimer();
    this._hideWorkspaceChrome();
    this.elements.viewContainer.innerHTML = `
      <section class="card max-w-xl mx-auto p-7 sm:p-10 text-center" role="status">
        <h1 class="text-2xl font-bold mb-3">Your profile is locked</h1>
        <p class="text-slate-500">For your privacy, enter your PIN to continue.</p>
      </section>
    `;
    try {
      await apiRequest('profiles/clear-selection', { method: 'POST', body: {} });
      const { profiles } = await apiRequest('profiles');
      this._showProfileChooser(profiles);
    } catch (error) {
      this._showStartupError(error);
    } finally {
      this.profileLockHandling = false;
    }
  },

  _showAccountSetup(session) {
    this._stopProfileIdleTimer();
    this._hideWorkspaceChrome();
    const setup = session.setup || {};
    const profileMissing = !setup.hasMainProfile;
    const pinMissing = !setup.hasPin;
    const householdMissing = !setup.hasHousehold;
    this.elements.viewContainer.innerHTML = `
      <section class="card max-w-xl mx-auto p-6 sm:p-9" aria-labelledby="setup-title">
        <div class="flex justify-end mb-4">
          <button type="button" class="theme-toggle" data-theme-toggle aria-label="Switch theme"></button>
        </div>
        <p class="text-sm font-semibold text-sky-500 mb-2">Account setup</p>
        <h1 id="setup-title" class="text-2xl sm:text-3xl font-bold mb-2">Finish setting up your budget</h1>
        <p class="text-slate-500 mb-6">Your progress is saved to your account. You can continue on this device without creating duplicate profiles or households.</p>
        <form id="account-setup-form" class="space-y-4">
          ${profileMissing ? `
            <div>
              <label class="form-label" for="setup-profile-name">Main profile name</label>
              <input class="form-input" id="setup-profile-name" name="profileName" maxlength="80" autocomplete="name" required>
            </div>
          ` : ''}
          ${pinMissing ? `
            <div>
              <label class="form-label" for="setup-pin">4-digit profile PIN</label>
              <input class="form-input" id="setup-pin" name="pin" type="password" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" autocomplete="off" required>
            </div>
          ` : ''}
          ${householdMissing ? `
            <div>
              <label class="form-label" for="setup-household-name">Household name</label>
              <input class="form-input" id="setup-household-name" name="householdName" maxlength="100" placeholder="e.g. Our Household" required>
            </div>
          ` : ''}
          <p id="setup-feedback" class="text-sm text-red-500" role="alert" hidden></p>
          <button class="btn btn-primary w-full" type="submit">Continue setup</button>
        </form>
      </section>
    `;
    this.elements.viewContainer.querySelector('#account-setup-form').addEventListener('submit', async event => {
      event.preventDefault();
      const form = event.currentTarget;
      const button = form.querySelector('[type="submit"]');
      const feedback = form.querySelector('#setup-feedback');
      button.disabled = true;
      feedback.hidden = true;
      try {
        await apiRequest('account/setup', {
          method: 'POST',
          body: Object.fromEntries(new FormData(form))
        });
        const { profiles } = await apiRequest('profiles');
        this._showProfileChooser(profiles);
      } catch (error) {
        feedback.textContent = error.message || 'Could not finish setup. Please try again.';
        feedback.hidden = false;
        button.disabled = false;
      }
    });
    applyTheme(getThemePreference());
    if (window.lucide) window.lucide.createIcons();
  },

  _renderDemoControls() {
    this.elements.appContext.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-3">
        <p class="text-sm font-semibold text-amber-700 dark:text-amber-300">
          <span class="inline-flex items-center gap-2"><span class="w-2 h-2 rounded-full bg-amber-400"></span>Demo Mode</span>
          <span class="font-normal text-slate-500 ml-2">Changes stay in memory and reset when you leave.</span>
        </p>
        <div class="flex items-center gap-2">
          <button type="button" class="theme-toggle context-theme-toggle" data-theme-toggle aria-label="Switch theme"></button>
          <a href="index.html" class="btn btn-secondary btn-sm">Exit demo</a>
        </div>
      </div>
    `;
  },

  _showWorkspaceChrome() {
    [this.elements.sidebar, this.elements.mobileHeader, this.elements.mobileFooter].forEach(element => {
      if (element) element.hidden = false;
    });
    this.elements.main?.classList.add('lg:ml-72');
    this.elements.appContext?.classList.remove('hidden');
    this.elements.viewContainer?.classList.add('app-view-container');
  },

  _hideWorkspaceChrome() {
    [this.elements.sidebar, this.elements.mobileHeader, this.elements.mobileFooter].forEach(element => {
      if (element) element.hidden = true;
    });
    this.elements.main?.classList.remove('lg:ml-72');
    this.elements.appContext?.classList.add('hidden');
    this.elements.viewContainer?.classList.remove('app-view-container');
  },

  _showStartupError(error) {
    this._stopProfileIdleTimer();
    this._hideWorkspaceChrome();
    this.elements.viewContainer.innerHTML = `
      <section class="card max-w-xl mx-auto p-7 sm:p-10 text-center">
        <h1 class="text-2xl font-bold mb-3">We couldn’t open your budget</h1>
        <p class="text-slate-500 mb-6" role="alert"></p>
        <div class="flex flex-wrap justify-center gap-3">
          <button type="button" class="btn btn-primary" id="retry-startup">Retry</button>
          <a class="btn btn-secondary" href="account.html">Back to account</a>
        </div>
      </section>
    `;
    this.elements.viewContainer.querySelector('[role="alert"]').textContent =
      error.message || 'Check your connection and try again.';
    this.elements.viewContainer.querySelector('#retry-startup').addEventListener('click', () => location.reload());
    applyTheme(getThemePreference());
    if (window.lucide) window.lucide.createIcons();
  },

  _startProfileIdleTimer() {
    if (Data.mode !== 'account' || !this.currentProfile) return;
    this._stopProfileIdleTimer();
    const activityEvents = ['pointerdown', 'keydown', 'touchstart'];
    const onActivity = () => {
      const now = Date.now();
      if (now - this.profileLastActivityAt >= PROFILE_IDLE_TIMEOUT_MS) {
        void this._showLockedProfileChooser();
        return;
      }
      this.profileLastActivityAt = now;
      clearTimeout(this.profileIdleTimer);
      this.profileIdleTimer = setTimeout(
        () => void this._showLockedProfileChooser(),
        PROFILE_IDLE_TIMEOUT_MS,
      );
    };
    this.profileActivityHandler = onActivity;
    this.profileVisibilityHandler = () => {
      if (!document.hidden) onActivity();
    };
    this.profileLastActivityAt = Date.now();
    for (const eventName of activityEvents) {
      document.addEventListener(eventName, onActivity, { passive: true });
    }
    document.addEventListener('scroll', onActivity, { passive: true, capture: true });
    document.addEventListener('visibilitychange', this.profileVisibilityHandler);
    this.profileIdleTimer = setTimeout(
      () => void this._showLockedProfileChooser(),
      PROFILE_IDLE_TIMEOUT_MS,
    );
    this.profileHeartbeatTimer = setInterval(async () => {
      if (Date.now() - this.profileLastActivityAt >= PROFILE_IDLE_TIMEOUT_MS) {
        await this._showLockedProfileChooser();
        return;
      }
      try {
        const session = await apiRequest('auth/session');
        if (!session.authenticated) {
          this._stopProfileIdleTimer();
          location.replace('account.html');
        } else if (session.needsProfileSelection || session.currentProfileId !== this.currentProfile?.id) {
          await this._showLockedProfileChooser();
        }
      } catch (error) {
        if (error.code !== 'CONTEXT_REQUIRED') {
          Toast.error(error.message || 'Could not verify your profile session.');
        }
      }
    }, PROFILE_HEARTBEAT_MS);
  },

  _stopProfileIdleTimer() {
    clearTimeout(this.profileIdleTimer);
    clearInterval(this.profileHeartbeatTimer);
    this.profileIdleTimer = null;
    this.profileHeartbeatTimer = null;
    if (this.profileActivityHandler) {
      for (const eventName of ['pointerdown', 'keydown', 'touchstart']) {
        document.removeEventListener(eventName, this.profileActivityHandler);
      }
      document.removeEventListener('scroll', this.profileActivityHandler, true);
      this.profileActivityHandler = null;
    }
    if (this.profileVisibilityHandler) {
      document.removeEventListener('visibilitychange', this.profileVisibilityHandler);
      this.profileVisibilityHandler = null;
    }
  },

  async _loadAccountControls() {
    try {
      const [{ profiles }, { households }] = await Promise.all([
        apiRequest('profiles'),
        apiRequest('households')
      ]);
      const session = await apiRequest('auth/session');
      const activeProfile = profiles.find(profile => profile.id === session.currentProfileId);
      this.profiles = profiles;
      this.currentProfile = activeProfile || null;
      this.households = households;
      this.currentRole = households.find(household => household.isCurrent)?.role || null;
      if (this.currentRole === 'Owner') {
        const [membersResult, invitesResult] = await Promise.all([
          apiRequest('households/members'),
          apiRequest('households/invites')
        ]);
        this.householdMembers = membersResult.members;
        this.pendingInvites = invitesResult.invites;
      } else {
        this.householdMembers = [];
        this.pendingInvites = [];
      }
      const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, character => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
      })[character]);
      this.elements.appContext.innerHTML = `
        <div class="account-toolbar">
          <label class="sr-only" for="household-select">Active household</label>
          <select id="household-select" class="form-select household-select" aria-label="Active household">
            ${households.map(household => `<option value="${escapeHTML(household.id)}" ${household.isCurrent ? 'selected' : ''}>${escapeHTML(household.name)} · ${escapeHTML(household.role)}</option>`).join('')}
          </select>
          <div class="active-profile" aria-label="Current profile">
            <span class="profile-avatar" aria-hidden="true">${escapeHTML((activeProfile?.name || '?').trim().charAt(0).toUpperCase())}</span>
            <strong>${escapeHTML(activeProfile?.name || 'Profile')}</strong>
          </div>
          <div class="account-toolbar-actions">
            <button type="button" class="btn btn-secondary btn-sm" id="switch-profile">Switch profile</button>
            <button type="button" class="theme-toggle context-theme-toggle" data-theme-toggle aria-label="Switch theme"></button>
            <button type="button" class="btn btn-logout btn-sm" id="log-out">Log out</button>
          </div>
        </div>
      `;
      this.elements.appContext.querySelector('#household-select').addEventListener('change', async event => {
        const control = event.currentTarget;
        control.disabled = true;
        try {
          await apiRequest('households/switch', {
            method: 'POST',
            body: { householdId: control.value }
          });
          const { profiles: availableProfiles } = await apiRequest('profiles');
          this._showProfileChooser(availableProfiles);
        } catch (error) {
          Toast.error(error.message || 'Could not switch households.');
          control.disabled = false;
        }
      });
      this.elements.appContext.querySelector('#switch-profile').addEventListener('click', async event => {
        const control = event.currentTarget;
        control.disabled = true;
        try {
          await apiRequest('profiles/clear-selection', { method: 'POST', body: {} });
          this._showProfileChooser(profiles);
        } catch (error) {
          Toast.error(error.message || 'Could not switch profiles.');
          control.disabled = false;
        }
      });
      this.elements.appContext.querySelector('#log-out').addEventListener('click', async event => {
        const control = event.currentTarget;
        control.disabled = true;
        try {
          await apiRequest('auth/logout', { method: 'POST', body: {} });
          location.replace('account.html');
        } catch (error) {
          Toast.error(error.message || 'Could not log out.');
          control.disabled = false;
        }
      });
      if (window.lucide) window.lucide.createIcons();
    } catch (error) {
      Toast.error(error.message || 'Could not load household controls.');
    }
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
    document.title = `${titles[viewName] || 'Mulanacious Budget'} | Mulanacious Budget`;
  },

  /**
   * Toggle mobile menu drawer
   * @private
   */
  _toggleMobileMenu() {
    if (!this.elements.mobileNav || !this.elements.mobileMenuBtn) return;
    const isHidden = this.elements.mobileNav.classList.toggle('hidden');
    this.elements.mobileMenuBtn.setAttribute('aria-expanded', String(!isHidden));
    this._setMenuIcon(isHidden ? 'menu' : 'x');
  },

  /** Lucide swaps <i> for <svg>, so rebuild the icon each time */
  _setMenuIcon(name) {
    this.elements.mobileMenuBtn.innerHTML = `<i data-lucide="${name}" class="w-6 h-6"></i>`;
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
    this._setMenuIcon('menu');
  },

  /**
   * Apply theme based on settings
   * @private
   */
  _applyTheme() {
    applyTheme(getThemePreference());

    // Re-initialize charts with new colors
    if (this.currentView && typeof this.currentView.refreshCharts === 'function') {
      this.currentView.refreshCharts();
    }
  },

  _setupThemeControls() {
    document.addEventListener('click', event => {
      const button = event.target.closest('[data-theme-toggle]');
      if (!button) return;
      try {
        const current = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
        setThemePreference(current === 'dark' ? 'light' : 'dark');
        if (this.currentView && typeof this.currentView.refreshCharts === 'function') {
          this.currentView.refreshCharts();
        }
      } catch (error) {
        Toast.error(error.message || 'Could not save your theme preference.');
      }
    });
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
      if (getThemePreference() === 'system') {
        applyTheme('system');
        if (this.currentView && typeof this.currentView.refreshCharts === 'function') {
          this.currentView.refreshCharts();
        }
      }
    });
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
    if (Modal._currentModal) return;

    const activeElement = document.activeElement;
    const isEditing = activeElement.isContentEditable ||
      ['INPUT', 'TEXTAREA', 'SELECT'].includes(activeElement.tagName);

    if (isEditing) return;

    // Ctrl/Cmd + K: Quick add transaction
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      this.showAddTransactionModal();
      return;
    }

    if (e.ctrlKey || e.metaKey || e.altKey) return;

    // T: Add a transaction
    if (e.key.toLowerCase() === 't') {
      this.showAddTransactionModal();
      return;
    }

    // G: Create a savings goal
    if (e.key.toLowerCase() === 'g') {
      this.Router.go('goals');
      setTimeout(() => this.currentView?.openAddModal?.(), 100);
      return;
    }

    // B: Open budgets
    if (e.key.toLowerCase() === 'b') {
      this.Router.go('budgets');
      return;
    }

    // ?: Restart the guided tour
    if (e.key === '?') {
      Onboarding.start();
      return;
    }

    if (e.key === 'ArrowLeft') {
      this.prevMonth();
      return;
    }

    if (e.key === 'ArrowRight') {
      this.nextMonth();
      return;
    }

    // Number keys 1-7: Quick navigation (when not in input)
    if (e.key >= '1' && e.key <= '7') {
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
   * @param {'income'|'expense'} [type='expense'] - Initial transaction type
   */
  showAddTransactionModal(type = 'expense') {
    if (this.currentViewName === 'transactions' && this.currentView && typeof this.currentView.openAddModal === 'function') {
      this.currentView.openAddModal(type);
    } else {
      Router.go('transactions');
      setTimeout(() => {
        if (this.currentView && typeof this.currentView.openAddModal === 'function') {
          this.currentView.openAddModal(type);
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
      const success = await Data.import(text);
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

// Make Onboarding available globally
window.Onboarding = Onboarding;

// Export for modules
export default App;