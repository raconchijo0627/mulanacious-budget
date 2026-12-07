/**
 * Toast Notification Component
 * Non-blocking notifications with auto-dismiss and action support
 */

import { escapeHTML } from '../utils.js';

export const Toast = {
  /** Container element */
  _container: null,

  /** Toast counter for unique IDs */
  _idCounter: 0,

  /** Default duration in ms */
  _defaultDuration: 4000,

  /**
   * Initialize toast container
   */
  init() {
    if (this._container) return;

    this._container = document.createElement('div');
    this._container.id = 'toast-container';
    this._container.className = 'fixed bottom-4 right-4 z-[2000] flex flex-col gap-2 pointer-events-none';
    this._container.setAttribute('aria-live', 'polite');
    this._container.setAttribute('aria-atomic', 'true');
    document.body.appendChild(this._container);
  },

  /**
   * Show a toast notification
   * @param {string} message - Message to display
   * @param {string} type - Toast type: 'success', 'error', 'info', 'warning'
   * @param {object} options - Options
   * @param {number} options.duration - Duration in ms (0 = no auto-dismiss)
   * @param {string} options.actionText - Action button text
   * @param {Function} options.onAction - Action callback
   * @param {Function} options.onClose - Close callback
   * @returns {string} Toast ID
   */
  show(message, type = 'info', options = {}) {
    this.init();

    const {
      duration = this._defaultDuration,
      actionText = null,
      onAction = null,
      onClose = null
    } = options;

    const id = `toast-${++this._idCounter}`;
    const icons = {
      success: '<i data-lucide="check-circle" class="w-5 h-5 text-green-500"></i>',
      error: '<i data-lucide="alert-circle" class="w-5 h-5 text-red-500"></i>',
      info: '<i data-lucide="info" class="w-5 h-5 text-sky-500"></i>',
      warning: '<i data-lucide="alert-triangle" class="w-5 h-5 text-amber-500"></i>'
    };

    const toast = document.createElement('div');
    toast.id = id;
    toast.className = `toast toast-${type} pointer-events-auto animate-slide-in`;
    toast.setAttribute('role', 'alert');
    toast.setAttribute('aria-live', 'assertive');

    toast.innerHTML = `
      <div class="flex items-start gap-3">
        <div class="flex-shrink-0">${icons[type] || icons.info}</div>
        <div class="flex-1 min-w-0">
          <p class="text-sm text-slate-900 dark:text-slate-100">${escapeHTML(message)}</p>
        </div>
        ${actionText ? `
          <button type="button" class="toast-action btn btn-sm btn-ghost text-xs font-medium" data-action>
            ${escapeHTML(actionText)}
          </button>
        ` : ''}
        <button type="button" class="toast-close flex-shrink-0 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300" aria-label="Dismiss">
          <i data-lucide="x" class="w-4 h-4"></i>
        </button>
      </div>
      ${duration > 0 ? '<div class="toast-progress" aria-hidden="true"></div>' : ''}
    `;

    // Add to container
    this._container.appendChild(toast);

    // Initialize Lucide icons
    if (window.lucide) {
      window.lucide.createIcons({ nodes: [toast] });
    }

    // Progress bar animation
    if (duration > 0) {
      const progress = toast.querySelector('.toast-progress');
      progress.style.width = '100%';
      progress.style.transitionDuration = `${duration}ms`;
      // Force reflow
      progress.offsetHeight;
      progress.style.width = '0%';
    }

    // Event listeners
    const closeBtn = toast.querySelector('.toast-close');
    const actionBtn = toast.querySelector('[data-action]');

    const close = () => this._remove(id, onClose);

    closeBtn.addEventListener('click', close);

    if (actionBtn && onAction) {
      actionBtn.addEventListener('click', () => {
        onAction();
        close();
      });
    }

    // Auto-dismiss
    if (duration > 0) {
      toast._dismissTimer = setTimeout(close, duration);
    }

    // Pause on hover
    toast.addEventListener('mouseenter', () => {
      if (toast._dismissTimer) {
        clearTimeout(toast._dismissTimer);
        const progress = toast.querySelector('.toast-progress');
        if (progress) progress.style.transitionDuration = '0ms';
      }
    });

    toast.addEventListener('mouseleave', () => {
      if (duration > 0) {
        toast._dismissTimer = setTimeout(close, 1000);
        const progress = toast.querySelector('.toast-progress');
        if (progress) {
          progress.style.transitionDuration = '1000ms';
          progress.offsetHeight;
          progress.style.width = '0%';
        }
      }
    });

    return id;
  },

  /**
   * Show success toast
   * @param {string} message - Message
   * @param {object} options - Options
   * @returns {string} Toast ID
   */
  success(message, options = {}) {
    return this.show(message, 'success', options);
  },

  /**
   * Show error toast
   * @param {string} message - Message
   * @param {object} options - Options
   * @returns {string} Toast ID
   */
  error(message, options = {}) {
    return this.show(message, 'error', { duration: 6000, ...options });
  },

  /**
   * Show info toast
   * @param {string} message - Message
   * @param {object} options - Options
   * @returns {string} Toast ID
   */
  info(message, options = {}) {
    return this.show(message, 'info', options);
  },

  /**
   * Show warning toast
   * @param {string} message - Message
   * @param {object} options - Options
   * @returns {string} Toast ID
   */
  warning(message, options = {}) {
    return this.show(message, 'warning', { duration: 5000, ...options });
  },

  /**
   * Remove a toast by ID
   * @private
   */
  _remove(id, onClose) {
    const toast = document.getElementById(id);
    if (!toast) return;

    if (toast._dismissTimer) {
      clearTimeout(toast._dismissTimer);
    }

    toast.style.animation = 'slideOutRight 0.2s ease forwards';
    toast.addEventListener('animationend', () => {
      toast.remove();
      if (onClose) onClose();
    }, { once: true });
  },

  /**
   * Remove all toasts
   */
  clear() {
    if (!this._container) return;
    this._container.querySelectorAll('.toast').forEach(toast => {
      if (toast._dismissTimer) clearTimeout(toast._dismissTimer);
      toast.remove();
    });
  },

  /**
   * Get toast count
   * @returns {number}
   */
  get count() {
    return this._container?.querySelectorAll('.toast').length || 0;
  }
};

// Add animation keyframes via style injection
if (!document.getElementById('toast-animations')) {
  const style = document.createElement('style');
  style.id = 'toast-animations';
  style.textContent = `
    @keyframes slideInRight {
      from { opacity: 0; transform: translateX(100%); }
      to { opacity: 1; transform: translateX(0); }
    }
    @keyframes slideOutRight {
      from { opacity: 1; transform: translateX(0); }
      to { opacity: 0; transform: translateX(100%); }
    }
    .animate-slide-in { animation: slideInRight 0.3s ease; }
    .toast-progress {
      position: absolute;
      bottom: 0;
      left: 0;
      height: 3px;
      background: currentColor;
      opacity: 0.3;
      border-radius: 0 0 var(--radius-lg) var(--radius-lg);
    }
    .toast-success .toast-progress { background: var(--success); }
    .toast-error .toast-progress { background: var(--danger); }
    .toast-info .toast-progress { background: var(--primary); }
    .toast-warning .toast-progress { background: var(--warning); }
  `;
  document.head.appendChild(style);
}

// Make Toast available globally
window.Toast = Toast;