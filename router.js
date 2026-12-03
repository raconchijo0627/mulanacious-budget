/**
 * Hash-based router for SPA navigation
 */

export const Router = {
  /** Valid route names */
  routes: ['dashboard', 'transactions', 'budgets', 'goals', 'insights', 'categories', 'settings'],

  /** Current active route */
  current: 'dashboard',

  /** Callback when route changes */
  _onChange: null,

  /**
   * Initialize router
   * @param {Function} onChange - Callback function(routeName)
   */
  init(onChange) {
    this._onChange = onChange;
    window.addEventListener('hashchange', () => this._handleHashChange());
    // Handle initial load
    this._handleHashChange();
  },

  /**
   * Handle hash change event
   * @private
   */
  _handleHashChange() {
    const hash = location.hash.slice(1) || 'dashboard';
    if (this.routes.includes(hash)) {
      this.current = hash;
      if (this._onChange) {
        this._onChange(hash);
      }
    } else {
      // Invalid route, redirect to dashboard
      this.go('dashboard');
    }
  },

  /**
   * Navigate to a route
   * @param {string} view - Route name
   */
  go(view) {
    if (this.routes.includes(view)) {
      location.hash = view;
    } else {
      console.warn(`Invalid route: ${view}`);
      location.hash = 'dashboard';
    }
  },

  /**
   * Get current route
   * @returns {string} Current route name
   */
  getCurrent() {
    return this.current;
  },

  /**
   * Check if route is valid
   * @param {string} view - Route name
   * @returns {boolean}
   */
  isValid(view) {
    return this.routes.includes(view);
  }
};

// Make Router available globally for debugging
window.Router = Router;