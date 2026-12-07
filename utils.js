/**
 * Utility functions for formatting, IDs, dates, and common operations
 */

export const fmt = {
  /**
   * Format currency amount
   * @param {number} amount - Amount in base units (e.g., dollars)
   * @param {string} currency - ISO 4217 currency code
   * @returns {string} Formatted currency string
   */
  currency(amount, currency = 'USD') {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(amount);
  },

  /**
   * Format plain number with grouping
   * @param {number} n - Number to format
   * @returns {string} Formatted number
   */
  number(n) {
    return new Intl.NumberFormat('en-US').format(n);
  },

  /**
   * Format date for display
   * @param {string|Date} dateStr - ISO date string or Date object
   * @param {object} opts - Intl.DateTimeFormat options
   * @returns {string} Formatted date
   */
  date(dateStr, opts = { month: 'short', day: 'numeric', year: 'numeric' }) {
    const date = typeof dateStr === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)
      ? new Date(...dateStr.split('-').map(Number).map((value, index) => index === 1 ? value - 1 : value))
      : (typeof dateStr === 'string' ? new Date(dateStr) : dateStr);
    if (isNaN(date.getTime())) return 'Invalid date';
    return new Intl.DateTimeFormat('en-US', opts).format(date);
  },

  /**
   * Format date for <input type="date"> (YYYY-MM-DD)
   * @param {string|Date} dateStr - ISO date string or Date object
   * @returns {string} YYYY-MM-DD format
   */
  dateInput(dateStr) {
    if (typeof dateStr === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
    const date = typeof dateStr === 'string' ? new Date(dateStr) : dateStr;
    if (isNaN(date.getTime())) return '';
    return date.toISOString().split('T')[0];
  },

  /**
   * Format relative time (e.g., "2 days ago")
   * @param {string|Date} dateStr - ISO date string or Date object
   * @returns {string} Relative time string
   */
  relativeTime(dateStr) {
    const date = typeof dateStr === 'string' ? new Date(dateStr) : dateStr;
    if (isNaN(date.getTime())) return '';
    const now = new Date();
    const diffMs = now - date;
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffMins = Math.floor(diffMs / (1000 * 60));

    if (diffDays > 0) return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
    if (diffHours > 0) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
    if (diffMins > 0) return `${diffMins} min${diffMins > 1 ? 's' : ''} ago`;
    return 'Just now';
  },

  /**
   * Calculate percentage
   * @param {number} value - Current value
   * @param {number} total - Total value
   * @returns {number} Percentage (0-100)
   */
  percent(value, total) {
    if (total === 0) return 0;
    return Math.min(100, Math.round((value / total) * 100));
  },

  /**
   * Generate unique ID
   * @returns {string} Unique identifier
   */
  id() {
    return crypto.randomUUID?.() ?? `id-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  },

  /**
   * Get month key for monthly grouping (YYYY-MM)
   * @param {Date} date - Date to get month key for
   * @param {number} monthStart - Day of month when month starts (1-28)
   * @returns {string} Month key in YYYY-MM format
   */
  monthKey(date = new Date(), monthStart = 1) {
    const d = new Date(date);
    // Adjust for month start day
    if (d.getDate() < monthStart) {
      d.setMonth(d.getMonth() - 1);
    }
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  },

  /**
   * Get array of month keys for the last N months
   * @param {number} count - Number of months
   * @param {number} monthStart - Day of month when month starts
   * @returns {string[]} Array of month keys (newest first)
   */
  monthKeys(count, monthStart = 1, timeZone = 'Asia/Manila') {
    const keys = [];
    const nowParts = dateUtils.today(timeZone).split('-').map(Number);
    const now = new Date(nowParts[0], nowParts[1] - 1, nowParts[2]);
    for (let i = 0; i < count; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      if (now.getDate() < monthStart && i === 0) {
        d.setMonth(d.getMonth() - 1);
      }
      keys.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
    }
    return keys;
  },

  /**
   * Parse month key to Date (first day of month)
   * @param {string} monthKey - YYYY-MM format
   * @returns {Date} First day of that month
   */
  parseMonthKey(monthKey) {
    const [year, month] = monthKey.split('-').map(Number);
    return new Date(year, month - 1, 1);
  },

  /**
   * Format month key for display
   * @param {string} monthKey - YYYY-MM format
   * @returns {string} Formatted month (e.g., "Jan 2024")
   */
  formatMonthKey(monthKey) {
    const date = this.parseMonthKey(monthKey);
    return new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric' }).format(date);
  },

  /**
   * Clamp value between min and max
   * @param {number} value - Value to clamp
   * @param {number} min - Minimum value
   * @param {number} max - Maximum value
   * @returns {number} Clamped value
   */
  clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  },

  /**
   * Debounce function
   * @param {Function} fn - Function to debounce
   * @param {number} ms - Milliseconds to wait
   * @returns {Function} Debounced function
   */
  debounce(fn, ms) {
    let timeoutId;
    return (...args) => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => fn(...args), ms);
    };
  },

  /**
   * Deep clone object
   * @param {any} obj - Object to clone
   * @returns {any} Cloned object
   */
  clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  },

  /**
   * Safe localStorage getItem with JSON parse
   * @param {string} key - Storage key
   * @param {any} fallback - Fallback value if parse fails
   * @returns {any} Parsed value or fallback
   */
  storageGet(key, fallback = null) {
    try {
      const item = localStorage.getItem(key);
      return item ? JSON.parse(item) : fallback;
    } catch {
      return fallback;
    }
  },

  /**
   * Safe localStorage setItem with JSON stringify
   * @param {string} key - Storage key
   * @param {any} value - Value to store
   * @returns {boolean} Success status
   */
  storageSet(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      if (e.name === 'QuotaExceededError') {
        console.error('localStorage quota exceeded');
      }
      return false;
    }
  }
};

export function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);
}

/**
 * DOM helper functions
 */
export const dom = {
  /**
   * Create element with attributes and children
   * @param {string} tag - Tag name
   * @param {object} attrs - Attributes object
   * @param {...(string|Node)} children - Child nodes or text
   * @returns {HTMLElement} Created element
   */
  create(tag, attrs = {}, ...children) {
    const el = document.createElement(tag);
    Object.entries(attrs).forEach(([key, value]) => {
      if (key === 'class') {
        el.className = value;
      } else if (key === 'dataset') {
        Object.entries(value).forEach(([k, v]) => el.dataset[k] = v);
      } else if (key.startsWith('on') && typeof value === 'function') {
        el.addEventListener(key.slice(2).toLowerCase(), value);
      } else {
        el.setAttribute(key, value);
      }
    });
    children.forEach(child => {
      if (child instanceof Node) {
        el.appendChild(child);
      } else {
        el.appendChild(document.createTextNode(child));
      }
    });
    return el;
  },

  /**
   * Set HTML content safely (sanitized)
   * @param {HTMLElement} el - Target element
   * @param {string} html - HTML string
   */
  setHTML(el, html) {
    el.innerHTML = html;
    // Re-initialize Lucide icons if present
    if (window.lucide) {
      window.lucide.createIcons({ nodes: [el] });
    }
  },

  /**
   * Get form data as object
   * @param {HTMLFormElement} form - Form element
   * @returns {object} Form data
   */
  formData(form) {
    const data = new FormData(form);
    const obj = {};
    for (const [key, value] of data.entries()) {
      if (obj[key] !== undefined) {
        if (!Array.isArray(obj[key])) obj[key] = [obj[key]];
        obj[key].push(value);
      } else {
        obj[key] = value;
      }
    }
    return obj;
  },

  /**
   * Fill form with data
   * @param {HTMLFormElement} form - Form element
   * @param {object} data - Data object
   */
  fillForm(form, data) {
    Object.entries(data).forEach(([key, value]) => {
      const input = form.querySelector(`[name="${key}"]`);
      if (!input) return;
      if (input.type === 'checkbox') {
        input.checked = Boolean(value);
      } else if (input.type === 'radio') {
        const radio = form.querySelector(`[name="${key}"][value="${value}"]`);
        if (radio) radio.checked = true;
      } else {
        input.value = value ?? '';
      }
    });
  }
};

/**
 * Date utilities for budget calculations
 */
export const dateUtils = {
  today(timeZone = 'Asia/Manila') {
    const parts = new Intl.DateTimeFormat('en', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(new Date());
    const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
    return `${values.year}-${values.month}-${values.day}`;
  },

  /**
   * Get start and end dates for a month key
   * @param {string} monthKey - YYYY-MM format
   * @param {number} monthStart - Day of month when month starts
   * @returns {{start: Date, end: Date}} Start and end dates
   */
  getMonthRange(monthKey, monthStart = 1) {
    const [year, month] = monthKey.split('-').map(Number);
    const start = new Date(year, month - 1, monthStart);
    const end = new Date(year, month, monthStart - 1);
    end.setHours(23, 59, 59, 999);
    return { start, end };
  },

  /**
   * Check if date falls within month range
   * @param {string|Date} dateStr - Date to check
   * @param {string} monthKey - YYYY-MM format
   * @param {number} monthStart - Day of month when month starts
   * @returns {boolean} True if date in range
   */
  inMonth(dateStr, monthKey, monthStart = 1) {
    const date = typeof dateStr === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)
      ? new Date(...dateStr.split('-').map(Number).map((value, index) => index === 1 ? value - 1 : value))
      : (typeof dateStr === 'string' ? new Date(dateStr) : dateStr);
    const { start, end } = this.getMonthRange(monthKey, monthStart);
    return date >= start && date <= end;
  },

  /**
   * Get month key for a specific date
   * @param {string|Date} dateStr - Date string or object
   * @param {number} monthStart - Day of month when month starts
   * @returns {string} Month key
   */
  getMonthKeyForDate(dateStr, monthStart = 1) {
    const date = typeof dateStr === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)
      ? new Date(...dateStr.split('-').map(Number).map((value, index) => index === 1 ? value - 1 : value))
      : (typeof dateStr === 'string' ? new Date(dateStr) : dateStr);
    return fmt.monthKey(date, monthStart);
  },

  monthKeyForToday(timeZone = 'Asia/Manila', monthStart = 1) {
    return this.getMonthKeyForDate(this.today(timeZone), monthStart);
  }
};