/**
 * Accessible Modal Component
 * Features: Focus trap, ESC to close, backdrop click, ARIA attributes
 */

import { escapeHTML } from '../utils.js';

export const Modal = {
  /** Currently open modal element */
  _currentModal: null,

  /** Element that had focus before modal opened */
  _previousActiveElement: null,

  /** Focusable elements selector */
  _focusableSelector: 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',

  /**
   * Open a modal
   * @param {string} html - Modal HTML content
   * @param {object} options - Modal options
   * @param {Function} options.onClose - Callback when modal closes
   * @param {string} options.size - Modal size: 'sm', 'md', 'lg', 'xl', 'full'
   * @param {boolean} options.closeOnBackdrop - Close on backdrop click (default: true)
   * @param {boolean} options.closeOnEsc - Close on ESC key (default: true)
   * @returns {HTMLElement} Modal element
   */
  open(html, options = {}) {
    const {
      onClose = null,
      size = 'md',
      closeOnBackdrop = true,
      closeOnEsc = true
    } = options;

    // Close any existing modal
    this.close();

    // Store previously focused element
    this._previousActiveElement = document.activeElement;

    // Size classes
    const sizeClasses = {
      sm: 'max-w-md',
      md: 'max-w-lg',
      lg: 'max-w-2xl',
      xl: 'max-w-4xl',
      full: 'max-w-[90vw]'
    };

    // Create overlay
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'modal-title');

    // Create modal container
    const modal = document.createElement('div');
    modal.className = `modal ${sizeClasses[size] || sizeClasses.md} w-full`;
    modal.innerHTML = html;

    // Append modal to overlay
    overlay.appendChild(modal);

    // Add to DOM
    document.body.appendChild(overlay);
    document.body.style.overflow = 'hidden';

    // Initialize Lucide icons in modal
    if (window.lucide) {
      window.lucide.createIcons({ nodes: [modal] });
    }

    // Store reference
    this._currentModal = overlay;

    // Focus management
    this._trapFocus(modal);

    // Event listeners
    const handleKeyDown = (e) => this._handleKeyDown(e, modal, onClose, closeOnEsc);
    const handleBackdropClick = (e) => this._handleBackdropClick(e, overlay, onClose, closeOnBackdrop);

    overlay.addEventListener('keydown', handleKeyDown);
    overlay.addEventListener('click', handleBackdropClick);

    // Store handlers for cleanup
    overlay._handlers = { handleKeyDown, handleBackdropClick };

    // Animate in
    requestAnimationFrame(() => {
      overlay.style.opacity = '1';
    });

    // Focus first focusable element
    this._focusFirstElement(modal);

    return modal;
  },

  /**
   * Update the content of the currently open modal
   * @param {string} html - Modal content
   * @returns {HTMLElement|null} Updated modal element
   */
  update(html) {
    const modal = this._currentModal?.querySelector('.modal');
    if (!modal) return null;

    modal.innerHTML = html;
    if (window.lucide) {
      window.lucide.createIcons({ nodes: [modal] });
    }

    return modal;
  },

  /**
   * Close the current modal
   * @param {boolean} triggerCallback - Whether to trigger onClose callback
   */
  close(triggerCallback = true) {
    if (!this._currentModal) return;

    const overlay = this._currentModal;
    const modal = overlay.querySelector('.modal');
    const handlers = overlay._handlers;

    // Remove event listeners
    if (handlers) {
      overlay.removeEventListener('keydown', handlers.handleKeyDown);
      overlay.removeEventListener('click', handlers.handleBackdropClick);
    }

    // Animate out
    overlay.style.opacity = '0';
    if (modal) {
      modal.style.opacity = '0';
      modal.style.transform = 'translateY(1rem)';
    }

    // Clean up after animation
    setTimeout(() => {
      overlay.remove();
      document.body.style.overflow = '';

      // Restore focus
      if (this._previousActiveElement && typeof this._previousActiveElement.focus === 'function') {
        this._previousActiveElement.focus();
      }

      this._currentModal = null;
      this._previousActiveElement = null;
    }, 200);
  },

  /**
   * Show a confirmation dialog
   * @param {string} message - Confirmation message
   * @param {object} options - Options
   * @param {string} options.confirmText - Confirm button text
   * @param {string} options.cancelText - Cancel button text
   * @param {string} options.type - Dialog type: 'danger', 'warning', 'info'
   * @returns {Promise<boolean>} Resolves true if confirmed, false if cancelled
   */
  confirm(message, options = {}) {
    const {
      confirmText = 'Confirm',
      cancelText = 'Cancel',
      type = 'warning',
      title = 'Confirm Action'
    } = options;

    const typeStyles = {
      danger: { btnClass: 'btn-danger', icon: 'alert-triangle', iconColor: 'text-red-500' },
      warning: { btnClass: 'btn-warning', icon: 'alert-circle', iconColor: 'text-amber-500' },
      info: { btnClass: 'btn-primary', icon: 'help-circle', iconColor: 'text-sky-500' }
    };

    const style = typeStyles[type] || typeStyles.warning;

    return new Promise((resolve) => {
      const html = `
        <div class="modal-header">
          <h2 id="modal-title" class="modal-title">${escapeHTML(title)}</h2>
          <button class="modal-close" aria-label="Close" data-modal-close>
            <i data-lucide="x" class="w-5 h-5"></i>
          </button>
        </div>
        <div class="modal-body">
          <div class="flex items-start gap-3">
            <i data-lucide="${style.icon}" class="w-6 h-6 flex-shrink-0 mt-0.5 ${style.iconColor}"></i>
            <p class="text-slate-600 dark:text-slate-300">${escapeHTML(message)}</p>
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" data-modal-cancel>${escapeHTML(cancelText)}</button>
          <button type="button" class="btn ${style.btnClass}" data-modal-confirm>${escapeHTML(confirmText)}</button>
        </div>
      `;

      const modal = this.open(html, { size: 'sm' });

      const confirmBtn = modal.querySelector('[data-modal-confirm]');
      const cancelBtn = modal.querySelector('[data-modal-cancel]');
      const closeBtn = modal.querySelector('[data-modal-close]');

      const cleanup = (result) => {
        this.close(false);
        resolve(result);
      };

      confirmBtn.addEventListener('click', () => cleanup(true));
      cancelBtn.addEventListener('click', () => cleanup(false));
      closeBtn.addEventListener('click', () => cleanup(false));
    });
  },

  /**
   * Show a prompt dialog with input
   * @param {string} message - Prompt message
   * @param {object} options - Options
   * @param {string} options.inputType - Input type: 'text', 'number', etc.
   * @param {string} options.placeholder - Input placeholder
   * @param {string} options.defaultValue - Default value
   * @param {Function} options.validate - Validation function
   * @returns {Promise<string|null>} Resolves with input value or null if cancelled
   */
  prompt(message, options = {}) {
    const {
      inputType = 'text',
      placeholder = '',
      defaultValue = '',
      validate = null,
      confirmText = 'Save',
      cancelText = 'Cancel',
      title = 'Enter Value'
    } = options;

    return new Promise((resolve) => {
      const html = `
        <div class="modal-header">
          <h2 id="modal-title" class="modal-title">${escapeHTML(title)}</h2>
          <button class="modal-close" aria-label="Close" data-modal-close>
            <i data-lucide="x" class="w-5 h-5"></i>
          </button>
        </div>
        <div class="modal-body">
          <p class="text-slate-600 dark:text-slate-300 mb-4">${escapeHTML(message)}</p>
          <input
            type="${inputType}"
            class="form-input"
            placeholder="${escapeHTML(placeholder)}"
            value="${escapeHTML(defaultValue)}"
            data-modal-input
            autocomplete="off"
          />
          <p class="form-error-message hidden" data-modal-error></p>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" data-modal-cancel>${escapeHTML(cancelText)}</button>
          <button type="button" class="btn btn-primary" data-modal-confirm disabled>${escapeHTML(confirmText)}</button>
        </div>
      `;

      const modal = this.open(html, { size: 'sm' });
      const input = modal.querySelector('[data-modal-input]');
      const errorEl = modal.querySelector('[data-modal-error]');
      const confirmBtn = modal.querySelector('[data-modal-confirm]');
      const cancelBtn = modal.querySelector('[data-modal-cancel]');
      const closeBtn = modal.querySelector('[data-modal-close]');

      // Focus input
      setTimeout(() => input.focus(), 100);

      // Validate on input
      input.addEventListener('input', () => {
        const value = input.value.trim();
        let isValid = true;
        let errorMsg = '';

        if (validate) {
          const result = validate(value);
          if (result !== true) {
            isValid = false;
            errorMsg = result;
          }
        }

        if (value === '' && inputType !== 'text') {
          isValid = false;
        }

        confirmBtn.disabled = !isValid;
        if (errorMsg) {
          errorEl.textContent = errorMsg;
          errorEl.classList.remove('hidden');
          input.classList.add('form-error');
        } else {
          errorEl.classList.add('hidden');
          input.classList.remove('form-error');
        }
      });

      // Handle Enter key
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !confirmBtn.disabled) {
          cleanup(input.value.trim());
        } else if (e.key === 'Escape') {
          cleanup(null);
        }
      });

      const cleanup = (value) => {
        this.close(false);
        resolve(value);
      };

      confirmBtn.addEventListener('click', () => cleanup(input.value.trim()));
      cancelBtn.addEventListener('click', () => cleanup(null));
      closeBtn.addEventListener('click', () => cleanup(null));
    });
  },

  /**
   * Handle keydown events for focus trap and ESC
   * @private
   */
  _handleKeyDown(e, modal, onClose, closeOnEsc) {
    if (e.key === 'Escape' && closeOnEsc) {
      e.preventDefault();
      this.close();
      if (onClose) onClose();
      return;
    }

    if (e.key === 'Tab') {
      this._trapFocusTab(e, modal);
    }
  },

  /**
   * Handle backdrop click
   * @private
   */
  _handleBackdropClick(e, overlay, onClose, closeOnBackdrop) {
    if (e.target === overlay && closeOnBackdrop) {
      this.close();
      if (onClose) onClose();
    }
  },

  /**
   * Trap focus within modal
   * @private
   */
  _trapFocus(modal) {
    const focusableElements = modal.querySelectorAll(this._focusableSelector);
    this._firstFocusable = focusableElements[0];
    this._lastFocusable = focusableElements[focusableElements.length - 1];
  },

  /**
   * Handle Tab key for focus trap
   * @private
   */
  _trapFocusTab(e, modal) {
    const focusableElements = modal.querySelectorAll(this._focusableSelector);
    if (focusableElements.length === 0) return;

    const first = focusableElements[0];
    const last = focusableElements[focusableElements.length - 1];

    if (e.shiftKey) {
      if (document.activeElement === first) {
        e.preventDefault();
        last.focus();
      }
    } else {
      if (document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  },

  /**
   * Focus first focusable element in modal
   * @private
   */
  _focusFirstElement(modal) {
    const focusable = modal.querySelector(this._focusableSelector);
    if (focusable) {
      focusable.focus();
    }
  },

  /**
   * Initialize modal component (no-op for now, but kept for API consistency)
   */
  init() {
    // Modal doesn't need initialization, but we provide this for API consistency
    // with Toast and Charts components
  }
};

// Make Modal available globally
window.Modal = Modal;