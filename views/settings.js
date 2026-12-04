/**
 * Settings View - App configuration, family members, data management
 */

import { fmt, dom } from '../utils.js';
import { Modal } from '../components/modal.js';
import { Toast } from '../components/toast.js';
import { Data } from '../data.js';

export class SettingsView {
  constructor(app) {
    this.app = app;
  }

  /**
   * Render settings view
   * @param {HTMLElement} container - Container element
   * @param {string} monthKey - Current month key
   * @param {string|null} memberFilter - Member filter
   */
  render(container, monthKey, memberFilter) {
    const settings = Data.getSettings();
    const members = Data.getMembers();
    const storageInfo = Data.getStorageInfo();

    container.innerHTML = this._getHTML(settings, members, storageInfo);
    this._bindEvents(container);
  }

  /**
   * Generate settings HTML
   * @private
   */
  _getHTML(settings, members, storageInfo) {
    const primaryMember = members.find(m => m.isPrimary);

    return `
      <div class="space-y-6 max-w-3xl" data-view="settings">
        <!-- Header -->
        <div>
          <h1 class="text-2xl font-black text-slate-900 dark:text-slate-100">Settings</h1>
          <p class="text-slate-500 dark:text-slate-400 mt-1">Manage your preferences, family members, and data</p>
        </div>

        <!-- General Settings -->
        <section class="settings-section" aria-labelledby="general-title">
          <div class="settings-section-header">
            <h2 id="general-title" class="settings-section-title">General</h2>
          </div>
          <div class="settings-section-body space-y-6">
            <div class="setting-row">
              <div class="setting-info">
                <p class="setting-label">Currency</p>
                <p class="setting-description">Default currency for all amounts</p>
              </div>
              <div class="setting-control">
                <select id="setting-currency" class="form-select w-48" aria-label="Currency">
                  <option value="USD" ${settings.currency === 'USD' ? 'selected' : ''}>USD ($)</option>
                  <option value="EUR" ${settings.currency === 'EUR' ? 'selected' : ''}>EUR (€)</option>
                  <option value="GBP" ${settings.currency === 'GBP' ? 'selected' : ''}>GBP (£)</option>
                  <option value="CAD" ${settings.currency === 'CAD' ? 'selected' : ''}>CAD ($)</option>
                  <option value="AUD" ${settings.currency === 'AUD' ? 'selected' : ''}>AUD ($)</option>
                  <option value="JPY" ${settings.currency === 'JPY' ? 'selected' : ''}>JPY (¥)</option>
                  <option value="INR" ${settings.currency === 'INR' ? 'selected' : ''}>INR (₹)</option>
                </select>
              </div>
            </div>

            <div class="setting-row">
              <div class="setting-info">
                <p class="setting-label">Month Starts On</p>
                <p class="setting-description">Day of month when budget period begins</p>
              </div>
              <div class="setting-control">
                <select id="setting-month-start" class="form-select w-32" aria-label="Month start day">
                  ${Array.from({ length: 28 }, (_, i) => i + 1).map(day => `
                    <option value="${day}" ${settings.monthStart === day ? 'selected' : ''}>${day}${this._getOrdinalSuffix(day)}</option>
                  `).join('')}
                </select>
              </div>
            </div>

            <div class="setting-row">
              <div class="setting-info">
                <p class="setting-label">Theme</p>
                <p class="setting-description">Color scheme for the application</p>
              </div>
              <div class="setting-control">
                <select id="setting-theme" class="form-select w-48" aria-label="Theme">
                  <option value="system" ${settings.theme === 'system' ? 'selected' : ''}>System Default</option>
                  <option value="light" ${settings.theme === 'light' ? 'selected' : ''}>Light</option>
                  <option value="dark" ${settings.theme === 'dark' ? 'selected' : ''}>Dark</option>
                </select>
              </div>
            </div>

            <div class="setting-row">
              <div class="setting-info">
                <p class="setting-label">Family Mode</p>
                <p class="setting-description">Enable multi-member tracking and sharing</p>
              </div>
              <div class="setting-control">
                <button type="button" class="toggle ${settings.familyMode ? 'checked' : ''}" id="setting-family-mode" role="switch" aria-checked="${settings.familyMode}" aria-label="Family mode">
                </button>
              </div>
            </div>
          </div>
        </section>

        <!-- Family Members -->
        <section class="settings-section" aria-labelledby="members-title">
          <div class="settings-section-header flex items-center justify-between">
            <h2 id="members-title" class="settings-section-title">Family Members</h2>
            <button class="btn btn-primary btn-sm" data-action="add-member">
              <i data-lucide="user-plus" class="w-4 h-4"></i>
              Add Member
            </button>
          </div>
          <div class="settings-section-body">
            <div class="space-y-4" id="members-list">
              ${members.map(member => this._renderMemberRow(member, members.length)).join('')}
            </div>
            <p class="text-sm text-slate-500 mt-4">Primary member (you) cannot be removed. Other members can be removed if they have no transactions or goals.</p>
          </div>
        </section>

        <!-- Data Management -->
        <section class="settings-section" aria-labelledby="data-title">
          <div class="settings-section-header">
            <h2 id="data-title" class="settings-section-title">Data Management</h2>
          </div>
          <div class="settings-section-body space-y-6">
            <div class="setting-row">
              <div class="setting-info">
                <p class="setting-label">Storage Usage</p>
                <p class="setting-description">${fmt.number(storageInfo.used)} KB of ~${fmt.number(storageInfo.quota / 1024)} KB (${storageInfo.percent}% used)</p>
              </div>
              <div class="setting-control">
                <div class="progress-bar w-48" style="height: 6px;" role="progressbar" aria-valuenow="${storageInfo.percent}" aria-valuemin="0" aria-valuemax="100">
                  <div class="progress-fill ${storageInfo.percent >= 80 ? 'red' : storageInfo.percent >= 60 ? 'amber' : 'green'}" style="width: ${storageInfo.percent}%"></div>
                </div>
              </div>
            </div>

            <div class="setting-row">
              <div class="setting-info">
                <p class="setting-label">Export Data</p>
                <p class="setting-description">Download all data as JSON file</p>
              </div>
              <div class="setting-control">
                <button class="btn btn-secondary" data-action="export-data">
                  <i data-lucide="download" class="w-4 h-4"></i>
                  Export JSON
                </button>
              </div>
            </div>

            <div class="setting-row">
              <div class="setting-info">
                <p class="setting-label">Import Data</p>
                <p class="setting-description">Restore data from JSON file (overwrites current data)</p>
              </div>
              <div class="setting-control">
                <label class="btn btn-secondary cursor-pointer">
                  <i data-lucide="upload" class="w-4 h-4"></i>
                  Import JSON
                  <input type="file" id="import-file" accept=".json" class="hidden" aria-label="Import JSON file">
                </label>
              </div>
            </div>

            <div class="setting-row">
              <div class="setting-info">
                <p class="setting-label">Reset Demo Data</p>
                <p class="setting-description">Restore original demo data (keeps your settings)</p>
              </div>
              <div class="setting-control">
                <button class="btn btn-secondary" data-action="reset-demo">
                  <i data-lucide="rotate-ccw" class="w-4 h-4"></i>
                  Reset Demo Data
                </button>
              </div>
            </div>
          </div>
        </section>

        <!-- Danger Zone -->
        <section class="settings-section danger-zone" aria-labelledby="danger-title">
          <div class="settings-section-header">
            <h2 id="danger-title" class="settings-section-title">Danger Zone</h2>
          </div>
          <div class="settings-section-body space-y-6">
            <div class="setting-row">
              <div class="setting-info">
                <p class="setting-label">Delete All Data</p>
                <p class="setting-description">Permanently delete all transactions, budgets, goals, categories, and members. This cannot be undone.</p>
              </div>
              <div class="setting-control">
                <button class="btn btn-danger" data-action="delete-all-data">
                  <i data-lucide="trash-2" class="w-4 h-4"></i>
                  Delete Everything
                </button>
              </div>
            </div>
          </div>
        </section>

        <!-- App Info -->
        <section class="settings-section" aria-labelledby="about-title">
          <div class="settings-section-header">
            <h2 id="about-title" class="settings-section-title">About</h2>
          </div>
          <div class="settings-section-body">
            <div class="space-y-3 text-sm text-slate-600 dark:text-slate-400">
              <p><strong>Family Budget Tracker</strong> v1.0.0</p>
              <p>A privacy-first, offline-capable budget tracker built with vanilla JavaScript.</p>
              <p>Data stored locally in your browser using localStorage.</p>
              <p class="pt-3 border-t border-slate-200">
                Built with: Tailwind CSS, Chart.js, Lucide Icons
              </p>
            </div>
          </div>
        </section>
      </div>
    `;
  }

  /**
   * Get ordinal suffix for day number
   * @private
   */
  _getOrdinalSuffix(day) {
    if (day >= 11 && day <= 13) return 'th';
    switch (day % 10) {
      case 1: return 'st';
      case 2: return 'nd';
      case 3: return 'rd';
      default: return 'th';
    }
  }

  /**
   * Render member row
   * @private
   */
  _renderMemberRow(member, totalMembers) {
    const isPrimary = member.isPrimary;
    const canDelete = !isPrimary;

    return `
      <div class="flex items-center justify-between p-4 bg-slate-50 rounded-lg" data-member-id="${member.id}">
        <div class="flex items-center gap-4">
          <div class="w-10 h-10 rounded-full flex items-center justify-center text-white font-semibold" style="background: ${member.color};">
            ${member.name.charAt(0).toUpperCase()}
          </div>
          <div>
            <p class="font-medium text-slate-900 dark:text-slate-100">${member.name} ${isPrimary ? '<span class="badge badge-income ml-2">Primary</span>' : ''}</p>
            <p class="text-sm text-slate-500">${isPrimary ? 'Your account' : 'Family member'}</p>
          </div>
        </div>
        <div class="flex items-center gap-3">
          ${!isPrimary ? `
            <button class="btn btn-ghost btn-icon btn-sm" data-action="edit-member" data-member-id="${member.id}" aria-label="Edit ${member.name}">
              <i data-lucide="edit-2" class="w-4 h-4"></i>
            </button>
            <button class="btn btn-ghost btn-icon btn-sm text-red-500 hover:bg-red-50" data-action="delete-member" data-member-id="${member.id}" aria-label="Delete ${member.name}">
              <i data-lucide="trash-2" class="w-4 h-4"></i>
            </button>
          ` : `
            <span class="text-xs text-slate-400">Cannot remove primary member</span>
          `}
        </div>
      </div>
    `;
  }

  /**
   * Bind event listeners
   * @private
   */
  _bindEvents(container) {
    // General settings
    container.querySelector('#setting-currency')?.addEventListener('change', (e) => {
      Data.updateSettings({ currency: e.target.value });
      Toast.success('Currency updated');
      this.app._applyTheme();
      this.app.currentView?.refresh?.();
    });

    container.querySelector('#setting-month-start')?.addEventListener('change', (e) => {
      Data.updateSettings({ monthStart: parseInt(e.target.value) });
      Toast.success('Month start updated');
      this.app.currentView?.refresh?.();
    });

    container.querySelector('#setting-theme')?.addEventListener('change', (e) => {
      Data.updateSettings({ theme: e.target.value });
      this.app._applyTheme();
      Toast.success('Theme updated');
    });

    container.querySelector('#setting-family-mode')?.addEventListener('click', (e) => {
      const btn = e.currentTarget;
      const newValue = !btn.classList.contains('checked');
      btn.classList.toggle('checked', newValue);
      btn.setAttribute('aria-checked', newValue);
      Data.updateSettings({ familyMode: newValue });
      Toast.success(newValue ? 'Family mode enabled' : 'Family mode disabled');
    });

    // Members
    container.querySelector('[data-action="add-member"]')?.addEventListener('click', () => this.openAddMemberModal());

    container.querySelectorAll('[data-action="edit-member"]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = e.currentTarget.dataset.memberId;
        this.openEditMemberModal(id);
      });
    });

    container.querySelectorAll('[data-action="delete-member"]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = e.currentTarget.dataset.memberId;
        this.deleteMember(id);
      });
    });

    // Data management
    container.querySelector('[data-action="export-data"]')?.addEventListener('click', () => this.app.exportData());

    container.querySelector('#import-file')?.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (file) {
        this.app.importData(file);
        e.target.value = '';
      }
    });

    container.querySelector('[data-action="reset-demo"]')?.addEventListener('click', async () => {
      const confirmed = await Modal.confirm(
        'This will replace all your transactions, budgets, and goals with fresh demo data. Your settings and categories will be kept.',
        {
          title: 'Reset Demo Data',
          confirmText: 'Reset',
          cancelText: 'Cancel',
          type: 'warning'
        }
      );
      if (confirmed) {
        // Keep settings and members, reset transactions/goals/categories
        const data = Data.load();
        const defaultData = Data.reset();
        Data.updateSettings(data.settings);
        data.members.forEach(m => Data.updateMember(m.id, m));
        Toast.success('Demo data reset');
        this.app._initViews();
        this.app._onRouteChange(this.app.currentViewName);
      }
    });

    container.querySelector('[data-action="delete-all-data"]')?.addEventListener('click', async () => {
      const confirmed = await Modal.confirm(
        'This will PERMANENTLY DELETE ALL YOUR DATA including transactions, budgets, goals, categories, members, and settings. This action CANNOT BE UNDONE. Type "DELETE" in the next prompt to confirm.',
        {
          title: 'Delete All Data',
          confirmText: 'I Understand',
          cancelText: 'Cancel',
          type: 'danger'
        }
      );

      if (confirmed) {
        const typed = await Modal.prompt(
          'Type "DELETE" to confirm permanent deletion of all data:',
          {
            title: 'Confirm Deletion',
            confirmText: 'Delete Everything',
            cancelText: 'Cancel',
            validate: (value) => value === 'DELETE' || 'Must type exactly "DELETE"'
          }
        );

        if (typed === 'DELETE') {
          localStorage.removeItem('app-family-budget:v1');
          Toast.success('All data deleted');
          setTimeout(() => location.reload(), 1000);
        }
      }
    });

    // Re-initialize Lucide icons
    if (window.lucide) {
      window.lucide.createIcons({ nodes: [container] });
    }
  }

  /**
   * Open add member modal
   */
  openAddMemberModal() {
    this._openMemberModal(null);
  }

  /**
   * Open edit member modal
   * @param {string} id - Member ID
   */
  openEditMemberModal(id) {
    this._openMemberModal(id);
  }

  /**
   * Open member modal (add or edit)
   * @private
   */
  _openMemberModal(editId) {
    const isEdit = !!editId;
    const member = editId ? Data.getMember(editId) : null;
    const members = Data.getMembers();

    const colors = [
      '#0EA5E9', '#F97316', '#22C55E', '#A855F7', '#EC4899', '#F43F5E',
      '#06B6D4', '#8B5CF6', '#EAB308', '#F59E0B', '#EF4444', '#14B8A6'
    ];

    const defaultName = member?.name || '';
    const defaultColor = member?.color || colors[members.length % colors.length];

    const html = `
      <form id="member-form" novalidate>
        <div class="modal-header">
          <h2 id="modal-title" class="modal-title">${isEdit ? 'Edit' : 'Add'} Family Member</h2>
          <button class="modal-close" aria-label="Close" data-modal-close>
            <i data-lucide="x" class="w-5 h-5"></i>
          </button>
        </div>
        <div class="modal-body space-y-4">
          <div>
            <label for="member-name" class="form-label">Name</label>
            <input type="text" id="member-name" name="name" class="form-input" value="${defaultName}" required placeholder="e.g., Alex" maxlength="20" aria-label="Member name">
          </div>

          <div>
            <label class="form-label">Color</label>
            <div class="color-picker" id="member-color-picker" role="listbox" aria-label="Select color">
              ${colors.map(color => `
                <button type="button" class="color-option ${defaultColor === color ? 'selected' : ''}" data-color="${color}" role="option" aria-selected="${defaultColor === color}" aria-label="${color}" style="background: ${color};"></button>
              `).join('')}
            </div>
            <input type="hidden" name="color" id="member-color" value="${defaultColor}">
          </div>

          ${!isEdit ? `
            <div class="flex items-center gap-3">
              <input type="checkbox" id="member-primary" name="isPrimary" class="w-4 h-4 text-sky-600 border-slate-300 rounded" ${members.length === 0 ? 'checked' : ''}>
              <label for="member-primary" class="text-sm text-slate-700">Set as primary member</label>
            </div>
          ` : ''}
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" data-modal-cancel>Cancel</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Save Changes' : 'Add Member'}</button>
        </div>
      </form>
    `;

    const modal = Modal.open(html, { size: 'md' });
    if (window.lucide) window.lucide.createIcons({ nodes: [modal] });

    // Color picker
    modal.querySelectorAll('.color-option').forEach(btn => {
      btn.addEventListener('click', () => {
        modal.querySelectorAll('.color-option').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        modal.querySelector('#member-color').value = btn.dataset.color;
      });
    });

    // Form submission
    const form = modal.querySelector('#member-form');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      this._saveMember(form, editId);
    });

    modal.querySelector('[data-modal-cancel]')?.addEventListener('click', () => Modal.close());
    modal.querySelector('[data-modal-close]')?.addEventListener('click', () => Modal.close());

    setTimeout(() => modal.querySelector('#member-name')?.focus(), 100);
  }

  /**
   * Save member from modal form
   * @private
   */
  _saveMember(form, editId) {
    const formData = new FormData(form);
    const memberData = {
      name: formData.get('name').trim(),
      color: formData.get('color'),
      isPrimary: formData.get('isPrimary') === 'on'
    };

    if (!memberData.name) {
      Toast.error('Please enter a name');
      return;
    }

    try {
      if (editId) {
        Data.updateMember(editId, memberData);
        Toast.success('Member updated');
      } else {
        Data.addMember(memberData);
        Toast.success('Member added');
      }
      Modal.close();
      this.refresh();
    } catch (e) {
      console.error('Save failed:', e);
      Toast.error(e.message || 'Failed to save member');
    }
  }

  /**
   * Delete member
   * @param {string} id - Member ID
   */
  async deleteMember(id) {
    const member = Data.getMember(id);
    if (!member) return;

    const transactions = Data.getTransactionsByMember(id);
    const goals = Data.getGoalsByMember(id);

    if (transactions.length > 0 || goals.length > 0) {
      const confirmed = await Modal.confirm(
        `"${member.name}" has ${transactions.length} transaction${transactions.length > 1 ? 's' : ''} and ${goals.length} goal${goals.length > 1 ? 's' : ''}. Deleting will also remove all associated data. This cannot be undone.`,
        {
          title: 'Delete Member & Data',
          confirmText: 'Delete All',
          cancelText: 'Cancel',
          type: 'danger'
        }
      );

      if (!confirmed) return;

      transactions.forEach(t => Data.deleteTransaction(t.id));
      goals.forEach(g => Data.deleteGoal(g.id));
    } else {
      const confirmed = await Modal.confirm(
        `Delete "${member.name}"? This cannot be undone.`,
        {
          title: 'Delete Member',
          confirmText: 'Delete',
          cancelText: 'Cancel',
          type: 'danger'
        }
      );

      if (!confirmed) return;
    }

    try {
      Data.deleteMember(id);
      Toast.success('Member deleted');
      this.refresh();
    } catch (e) {
      console.error('Delete failed:', e);
      Toast.error(e.message || 'Failed to delete member');
    }
  }

  /**
   * Refresh view
   */
  refresh() {
    if (this.app.currentViewName === 'settings') {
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