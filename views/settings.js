/**
 * Settings View - App configuration, family members, data management
 */

import { fmt, dom } from '../utils.js';
import { Modal } from '../components/modal.js';
import { Toast } from '../components/toast.js';
import { Data } from '../data.js';
import { apiRequest } from '../api-client.js';
import { getThemePreference, setThemePreference } from '../theme.js';

const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[character]);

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
    const hasData = members.length > 0; // Settings always has some data (at least the primary member)
    const accountMode = Data.mode === 'account';
    const canManageProfiles = accountMode && this.app.currentProfile?.isMain;
    const currentRole = this.app.currentRole;
    const familyMembersSection = accountMode ? '' : `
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
    `;

    return `
      <div class="space-y-6 max-w-3xl" data-view="settings">
        <!-- Empty State - Show when no members yet -->
        ${!members.length > 0 ? `
          <div class="empty-state h-full flex items-center justify-center p-12" data-empty-state="settings">
            <div class="text-center space-y-6">
              <div class="w-24 h-24 mx-auto rounded-full bg-primary/10 flex items-center justify-center">
                <i data-lucide="user-plus" class="w-12 h-12 text-primary"></i>
              </div>
              <div class="space-y-2">
                <h2 class="text-2xl font-bold text-slate-900 dark:text-slate-100">Settings</h2>
                <p class="text-slate-500 dark:text-slate-400 max-w-md mx-auto">No family members configured. Add your primary member and others to get started.</p>
              </div>
              <div class="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
                <button class="btn btn-primary btn-lg" data-action="add-member" data-tour="add-member" title="Add Family Member (shortcut: A)">
                  <i data-lucide="user-plus" class="w-5 h-5"></i>
                  <span>Add Member</span>
                </button>
                <button class="btn btn-secondary btn-lg" data-action="prev-month" title="Go to Settings">
                  <i data-lucide="layout-dashboard" class="w-5 h-5"></i>
                  <span>Settings</span>
                </button>
              </div>
              <div class="text-xs text-slate-400 space-y-1 pt-4 border-t border-slate-200 w-full max-w-md">
                <p><kbd class="px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 rounded text-slate-600 dark:text-slate-300">A</kbd> Add Member &nbsp; <kbd class="px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 rounded text-slate-600 dark:text-slate-300">?</kbd> Press for guided tour</p>
              </div>
            </div>
          </div>
        ` : ''}

        <!-- Header -->
        <div>
          <h1 class="text-2xl font-black text-slate-900 dark:text-slate-100">Settings</h1>
          <p class="text-slate-500 dark:text-slate-400 mt-1">Manage your preferences, profiles, and household data</p>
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
                <select id="setting-currency" class="form-select w-48" aria-label="Currency" ${accountMode && currentRole !== 'Owner' ? 'disabled' : ''}>
                  <option value="USD" ${settings.currency === 'USD' ? 'selected' : ''}>USD ($)</option>
                  <option value="EUR" ${settings.currency === 'EUR' ? 'selected' : ''}>EUR (€)</option>
                  <option value="GBP" ${settings.currency === 'GBP' ? 'selected' : ''}>GBP (£)</option>
                  <option value="CAD" ${settings.currency === 'CAD' ? 'selected' : ''}>CAD ($)</option>
                  <option value="AUD" ${settings.currency === 'AUD' ? 'selected' : ''}>AUD ($)</option>
                  <option value="JPY" ${settings.currency === 'JPY' ? 'selected' : ''}>JPY (¥)</option>
                  <option value="INR" ${settings.currency === 'INR' ? 'selected' : ''}>INR (₹)</option>
                  <option value="PHP" ${settings.currency === 'PHP' ? 'selected' : ''}>PHP (₱)</option>
                </select>
              </div>
            </div>

            <div class="setting-row">
              <div class="setting-info">
                <p class="setting-label">Month Starts On</p>
                <p class="setting-description">Day of month when budget period begins</p>
              </div>
              <div class="setting-control">
                <select id="setting-month-start" class="form-select w-32" aria-label="Month start day" ${accountMode && currentRole !== 'Owner' ? 'disabled' : ''}>
                  ${Array.from({ length: 28 }, (_, i) => i + 1).map(day => `
                    <option value="${day}" ${settings.monthStart === day ? 'selected' : ''}>${day}${this._getOrdinalSuffix(day)}</option>
                  `).join('')}
                </select>
              </div>
            </div>

            <div class="setting-row">
              <div class="setting-info">
                <p class="setting-label">Theme</p>
                <p class="setting-description">System Default follows your device. Light or Dark is remembered on this device.</p>
              </div>
              <div class="setting-control">
                <select id="setting-theme" class="form-select w-48" aria-label="Theme">
                  <option value="system" ${getThemePreference() === 'system' ? 'selected' : ''}>System Default</option>
                  <option value="light" ${getThemePreference() === 'light' ? 'selected' : ''}>Light</option>
                  <option value="dark" ${getThemePreference() === 'dark' ? 'selected' : ''}>Dark</option>
                </select>
              </div>
            </div>

            <div class="setting-row">
              <div class="setting-info">
                <p class="setting-label">Family Mode</p>
                <p class="setting-description">Enable multi-member tracking and sharing</p>
              </div>
              <div class="setting-control">
                <button type="button" class="toggle ${settings.familyMode ? 'checked' : ''}" id="setting-family-mode" role="switch" aria-checked="${settings.familyMode}" aria-label="Family mode" data-tour="family-mode" ${accountMode && currentRole !== 'Owner' ? 'disabled' : ''}>
                </button>
              </div>
            </div>
          </div>
        </section>

        ${accountMode ? `
          <section class="settings-section" aria-labelledby="account-profiles-title">
            <div class="settings-section-header">
              <h2 id="account-profiles-title" class="settings-section-title">Budgeting profiles</h2>
            </div>
            <div class="settings-section-body space-y-5">
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                ${this.app.profiles.map(profile => `
                  <div class="flex items-center gap-3 rounded-xl border border-slate-200 dark:border-slate-700 p-3">
                    <span class="w-10 h-10 rounded-full bg-sky-600 text-white flex items-center justify-center font-bold">${escapeHTML(profile.name.trim().charAt(0).toUpperCase())}</span>
                    <div><p class="font-semibold">${escapeHTML(profile.name)}</p><p class="text-xs text-slate-500">${profile.isMain ? 'Main profile' : 'Family profile'}</p></div>
                  </div>
                `).join('')}
              </div>
              ${canManageProfiles ? `
                <form id="create-profile-form" class="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-slate-200 dark:border-slate-700 pt-5">
                  <div><label class="form-label" for="new-profile-name">Profile name</label><input id="new-profile-name" name="name" class="form-input" maxlength="80" required></div>
                  <div><label class="form-label" for="new-profile-role">Access in this household</label>
                    <select id="new-profile-role" name="role" class="form-select">
                      ${currentRole !== 'Viewer' ? '<option value="Member">Member — can add own entries</option>' : ''}
                      <option value="Viewer">Viewer — view only</option>
                    </select>
                  </div>
                  <div><label class="form-label" for="new-profile-pin">4-digit profile PIN</label><input id="new-profile-pin" name="pin" type="password" class="form-input" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" required></div>
                  <div class="flex items-end"><button class="btn btn-primary w-full" type="submit">Add profile</button></div>
                </form>
                <form id="change-profile-pin-form" class="grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-slate-200 dark:border-slate-700 pt-5">
                  <div><label class="form-label" for="pin-profile-id">Profile</label><select id="pin-profile-id" name="profileId" class="form-select">${this.app.profiles.map(profile => `<option value="${escapeHTML(profile.id)}">${escapeHTML(profile.name)}</option>`).join('')}</select></div>
                  <div><label class="form-label" for="replacement-pin">New PIN</label><input id="replacement-pin" name="pin" type="password" class="form-input" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" required></div>
                  <div><label class="form-label" for="pin-account-password">Account password</label><input id="pin-account-password" name="password" type="password" class="form-input" autocomplete="current-password" required></div>
                  <div class="sm:col-span-3"><button class="btn btn-secondary" type="submit">Update profile PIN</button></div>
                </form>
              ` : '<p class="text-sm text-slate-500">Only the main profile can add profiles or update profile PINs.</p>'}
            </div>
          </section>
          <section class="settings-section" aria-labelledby="household-sharing-title">
            <div class="settings-section-header"><h2 id="household-sharing-title" class="settings-section-title">Household sharing</h2></div>
            <div class="settings-section-body space-y-5">
              <form id="create-household-form" class="flex flex-col sm:flex-row gap-3">
                <div class="flex-1"><label class="form-label" for="new-household-name">Create another household</label><input id="new-household-name" name="name" class="form-input" maxlength="100" placeholder="e.g. Shared apartment" required></div>
                <button class="btn btn-secondary sm:self-end" type="submit">Create household</button>
              </form>
              ${currentRole === 'Owner' ? `
                <form id="invite-household-form" class="grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-slate-200 dark:border-slate-700 pt-5">
                  <div class="sm:col-span-2"><label class="form-label" for="invite-email">Invite by email or shareable link</label><input id="invite-email" name="email" type="email" class="form-input" required></div>
                  <div><label class="form-label" for="invite-role">Role</label><select id="invite-role" name="role" class="form-select"><option value="Member">Member</option><option value="Viewer">Viewer</option></select></div>
                  <div class="sm:col-span-3"><button class="btn btn-primary" type="submit">Send invitation</button></div>
                </form>
                <div id="invite-link-area" class="hidden border-t border-slate-200 dark:border-slate-700 pt-4 space-y-2">
                  <label class="form-label" for="invite-link">Share this link only with the invited email address</label>
                  <div class="flex flex-col sm:flex-row gap-2">
                    <input id="invite-link" class="form-input min-w-0" type="url" readonly aria-label="Household invitation link">
                    <button type="button" class="btn btn-secondary" data-action="copy-invite-link">Copy link</button>
                  </div>
                  <p class="text-xs text-slate-500">The link works once, expires in 7 days, and can only be accepted by the email address above.</p>
                </div>
                <div class="border-t border-slate-200 dark:border-slate-700 pt-5 space-y-3">
                  <h3 class="font-semibold">Household members</h3>
                  ${this.app.householdMembers.map(member => `
                    <div class="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-50 dark:bg-slate-900 p-3" data-user-id="${escapeHTML(member.userId)}">
                      <div><p class="font-medium">${escapeHTML(member.name || member.email)}</p><p class="text-xs text-slate-500">${escapeHTML(member.email)}</p></div>
                      <div class="flex items-center gap-2">
                        <select class="form-select member-role" aria-label="Role for ${escapeHTML(member.email)}" data-user-id="${escapeHTML(member.userId)}" ${member.role === 'Owner' && this.app.householdMembers.filter(item => item.role === 'Owner').length === 1 ? 'disabled' : ''}>
                          ${['Owner', 'Member', 'Viewer'].map(role => `<option value="${role}" ${role === member.role ? 'selected' : ''}>${role}</option>`).join('')}
                        </select>
                        ${member.role !== 'Owner' ? `<button type="button" class="btn btn-ghost btn-sm text-red-500 remove-household-member" data-user-id="${escapeHTML(member.userId)}">Remove</button>` : ''}
                      </div>
                    </div>
                  `).join('')}
                </div>
                ${this.app.pendingInvites.length ? `
                  <div class="border-t border-slate-200 dark:border-slate-700 pt-5 space-y-3">
                    <h3 class="font-semibold">Pending invitations</h3>
                    ${this.app.pendingInvites.map(invite => `
                      <div class="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-50 dark:bg-slate-900 p-3">
                        <p class="text-sm">${escapeHTML(invite.email)} · ${escapeHTML(invite.role)}</p>
                        <button type="button" class="btn btn-ghost btn-sm text-red-500 cancel-household-invite" data-invite-id="${escapeHTML(invite.inviteId)}">Cancel invitation</button>
                      </div>
                    `).join('')}
                  </div>
                ` : ''}
              ` : '<p class="text-sm text-slate-500 border-t border-slate-200 dark:border-slate-700 pt-5">Only the household owner can invite people.</p>'}
              <p id="household-feedback" class="text-sm" role="status" aria-live="polite"></p>
            </div>
          </section>
          <section class="settings-section" aria-labelledby="account-security-title">
            <div class="settings-section-header"><h2 id="account-security-title" class="settings-section-title">Account security</h2></div>
            <div class="settings-section-body flex flex-wrap items-center justify-between gap-3">
              <p class="text-sm text-slate-500">Sign out this account from every device, including this one.</p>
              <button type="button" class="btn btn-danger" data-action="logout-all">Log out of all devices</button>
            </div>
          </section>
        ` : ''}

        <!-- Family Members -->
        ${familyMembersSection}

        <!-- Data Management -->
        <section class="settings-section" aria-labelledby="data-title">
          <div class="settings-section-header">
            <h2 id="data-title" class="settings-section-title">Data Management</h2>
          </div>
          <div class="settings-section-body space-y-6">
            <div class="setting-row">
              <div class="setting-info">
                <p class="setting-label">${accountMode ? 'Data sync' : 'Demo data'}</p>
                <p class="setting-description">${accountMode ? 'Your account data is securely synchronized through your household database.' : 'Demo changes stay in memory and reset when you leave demo mode.'}</p>
                ${storageInfo.percent >= 80 ? '<p class="text-xs text-red-500 mt-1">Consider exporting and clearing old data</p>' : ''}
              </div>
              <div class="setting-control">
                ${accountMode ? '<span class="badge badge-income">Cloud synced</span>' : '<span class="badge">Temporary</span>'}
              </div>
            </div>

            <div class="setting-row">
              <div class="setting-info">
                <p class="setting-label">Export Data</p>
                <p class="setting-description">Download the data visible to your current profile</p>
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
                <p class="setting-description">Merge entries from a validated JSON backup. Existing entries are not overwritten.</p>
              </div>
              <div class="setting-control">
                <label class="btn btn-secondary cursor-pointer">
                  <i data-lucide="upload" class="w-4 h-4"></i>
                  Import JSON
                  <input type="file" id="import-file" accept=".json" class="hidden" aria-label="Import JSON file">
                </label>
              </div>
            </div>

            ${Data.mode === 'demo' ? `<div class="setting-row">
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
            </div>` : ''}

            ${!accountMode || currentRole === 'Owner' ? `<div class="setting-row">
              <div class="setting-info">
                <p class="setting-label">Restart Onboarding</p>
                <p class="setting-description">Show the welcome and setup flow again</p>
              </div>
              <div class="setting-control">
                <button class="btn btn-secondary" data-action="restart-onboarding">
                  <i data-lucide="help-circle" class="w-4 h-4"></i>
                  Restart Tour
                </button>
              </div>
            </div>` : ''}
          </div>
        </section>

        <!-- Danger Zone -->
        ${Data.mode === 'local' ? `<section class="settings-section danger-zone" aria-labelledby="danger-title">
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
        </section>` : ''}

        <!-- App Info -->
        <section class="settings-section" aria-labelledby="about-title">
          <div class="settings-section-header">
            <h2 id="about-title" class="settings-section-title">About</h2>
          </div>
          <div class="settings-section-body">
            <div class="space-y-3 text-sm text-slate-600 dark:text-slate-400">
              <p><strong>Mulanacious Budget</strong></p>
              <p>Track spending, plan budgets, and reach savings goals together.</p>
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
          <div class="w-10 h-10 rounded-full flex items-center justify-center text-white font-semibold" style="background: ${escapeHTML(member.color)};">
            ${escapeHTML(member.name.charAt(0).toUpperCase())}
          </div>
          <div>
            <p class="font-medium text-slate-900 dark:text-slate-100">${escapeHTML(member.name)} ${isPrimary ? '<span class="badge badge-income ml-2">Primary</span>' : ''}</p>
            <p class="text-sm text-slate-500">${isPrimary ? 'Your account' : 'Family member'}</p>
          </div>
        </div>
        <div class="flex items-center gap-3">
          ${!isPrimary ? `
            <button class="btn btn-ghost btn-icon btn-sm" data-action="edit-member" data-member-id="${escapeHTML(member.id)}" aria-label="Edit ${escapeHTML(member.name)}">
              <i data-lucide="edit-2" class="w-4 h-4"></i>
            </button>
            <button class="btn btn-ghost btn-icon btn-sm text-red-500 hover:bg-red-50" data-action="delete-member" data-member-id="${escapeHTML(member.id)}" aria-label="Delete ${escapeHTML(member.name)}">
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
    const showHouseholdFeedback = (text, isError = false) => {
      const feedback = container.querySelector('#household-feedback');
      if (!feedback) return;
      feedback.textContent = text;
      feedback.className = `text-sm ${isError ? 'text-red-500' : 'text-emerald-500'}`;
    };
    const saveSetting = async (updates, message) => {
      try {
        await Data.updateSettings(updates);
        Toast.success(message);
        this.app._applyTheme();
        this.app.currentView?.refresh?.();
      } catch (error) {
        Toast.error(error.message || 'Could not save setting.');
        this.app._initViews();
        this.app._onRouteChange('settings');
      }
    };

    container.querySelector('#create-household-form')?.addEventListener('submit', async event => {
      event.preventDefault();
      const form = event.currentTarget;
      const button = form.querySelector('[type="submit"]');
      button.disabled = true;
      try {
        await apiRequest('households', { method: 'POST', body: Object.fromEntries(new FormData(form)) });
        location.reload();
      } catch (error) {
        showHouseholdFeedback(error.message || 'Could not create household.', true);
        button.disabled = false;
      }
    });

    container.querySelector('#invite-household-form')?.addEventListener('submit', async event => {
      event.preventDefault();
      const form = event.currentTarget;
      const button = form.querySelector('[type="submit"]');
      button.disabled = true;
      try {
        const { inviteUrl } = await apiRequest('households/invites', {
          method: 'POST',
          body: Object.fromEntries(new FormData(form))
        });
        const inviteLink = container.querySelector('#invite-link');
        inviteLink.value = inviteUrl;
        container.querySelector('#invite-link-area').classList.remove('hidden');
        form.reset();
        showHouseholdFeedback('Invitation sent. You can also share the link above with that same email address.');
      } catch (error) {
        showHouseholdFeedback(error.message || 'Could not send invitation.', true);
      } finally {
        button.disabled = false;
      }
    });

    container.querySelector('[data-action="copy-invite-link"]')?.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(container.querySelector('#invite-link').value);
        showHouseholdFeedback('Invitation link copied. Only the invited email can accept it.');
      } catch {
        showHouseholdFeedback('Could not copy the link. Select the link above and copy it manually.', true);
      }
    });

    container.querySelector('#create-profile-form')?.addEventListener('submit', async event => {
      event.preventDefault();
      const form = event.currentTarget;
      const button = form.querySelector('[type="submit"]');
      button.disabled = true;
      try {
        const { profile } = await apiRequest('profiles', {
          method: 'POST',
          body: Object.fromEntries(new FormData(form))
        });
        this.app.profiles.push(profile);
        Toast.success('Profile added');
        this.app._initViews();
        this.app._onRouteChange('settings');
      } catch (error) {
        Toast.error(error.message || 'Could not add profile.');
        button.disabled = false;
      }
    });

    container.querySelector('#change-profile-pin-form')?.addEventListener('submit', async event => {
      event.preventDefault();
      const form = event.currentTarget;
      const button = form.querySelector('[type="submit"]');
      button.disabled = true;
      try {
        await apiRequest('profiles/pin', {
          method: 'POST',
          body: { ...Object.fromEntries(new FormData(form)), action: 'reset' }
        });
        form.reset();
        Toast.success('Profile PIN updated');
      } catch (error) {
        Toast.error(error.message || 'Could not update profile PIN.');
      } finally {
        button.disabled = false;
      }
    });

    const refreshAccountSettings = async () => {
      await this.app._loadAccountControls();
      this.app._initViews();
      this.app._onRouteChange('settings');
    };

    container.querySelectorAll('.member-role').forEach(select => {
      select.addEventListener('change', async event => {
        const control = event.currentTarget;
        const oldRole = control.dataset.previousRole || [...control.options].find(option => option.defaultSelected)?.value;
        control.disabled = true;
        try {
          await apiRequest('households/members/role', {
            method: 'POST',
            body: { userId: control.dataset.userId, role: control.value }
          });
          await refreshAccountSettings();
          Toast.success('Household role updated');
        } catch (error) {
          Toast.error(error.message || 'Could not update household role.');
          control.value = oldRole || 'Member';
          control.disabled = false;
        }
      });
    });

    container.querySelectorAll('.remove-household-member').forEach(button => {
      button.addEventListener('click', async event => {
        const control = event.currentTarget;
        const confirmed = await Modal.confirm(
          'This person will immediately lose access to this household. Their past shared entries will remain.',
          { title: 'Remove household member', confirmText: 'Remove access', type: 'danger' }
        );
        if (!confirmed) return;
        control.disabled = true;
        try {
          await apiRequest('households/members/remove', {
            method: 'POST',
            body: { userId: control.dataset.userId }
          });
          await refreshAccountSettings();
          Toast.success('Household access removed');
        } catch (error) {
          Toast.error(error.message || 'Could not remove household access.');
          control.disabled = false;
        }
      });
    });

    container.querySelectorAll('.cancel-household-invite').forEach(button => {
      button.addEventListener('click', async event => {
        const control = event.currentTarget;
        control.disabled = true;
        try {
          await apiRequest('households/invites/cancel', {
            method: 'POST',
            body: { inviteId: control.dataset.inviteId }
          });
          await refreshAccountSettings();
          Toast.success('Invitation cancelled');
        } catch (error) {
          Toast.error(error.message || 'Could not cancel invitation.');
          control.disabled = false;
        }
      });
    });

    container.querySelector('[data-action="logout-all"]')?.addEventListener('click', async event => {
      const button = event.currentTarget;
      const confirmed = await Modal.confirm(
        'This will sign you out from all devices and remove all trusted-device approvals.',
        { title: 'Log out everywhere', confirmText: 'Log out everywhere', type: 'warning' }
      );
      if (!confirmed) return;
      button.disabled = true;
      try {
        await apiRequest('auth/logout-all', { method: 'POST', body: {} });
        location.replace('account.html');
      } catch (error) {
        Toast.error(error.message || 'Could not log out from all devices.');
        button.disabled = false;
      }
    });

    // General settings
    container.querySelector('#setting-currency')?.addEventListener('change', async (e) => {
      e.currentTarget.disabled = true;
      await saveSetting({ currency: e.currentTarget.value }, 'Currency updated');
      e.currentTarget.disabled = false;
    });

    container.querySelector('#setting-month-start')?.addEventListener('change', async (e) => {
      e.currentTarget.disabled = true;
      await saveSetting({ monthStart: parseInt(e.currentTarget.value) }, 'Month start updated');
      e.currentTarget.disabled = false;
    });

    container.querySelector('#setting-theme')?.addEventListener('change', (e) => {
      try {
        setThemePreference(e.currentTarget.value);
        this.app.currentView?.refreshCharts?.();
        Toast.success('Theme updated');
      } catch (error) {
        Toast.error(error.message || 'Could not save your theme preference.');
      }
    });

    container.querySelector('#setting-family-mode')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      const newValue = !btn.classList.contains('checked');
      await saveSetting({ familyMode: newValue }, newValue ? 'Family mode enabled' : 'Family mode disabled');
      btn.disabled = false;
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

    // Restart onboarding
    container.querySelector('[data-action="restart-onboarding"]')?.addEventListener('click', () => {
      if (window.Onboarding) {
        window.Onboarding.reset();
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
            <input type="text" id="member-name" name="name" class="form-input" value="${escapeHTML(defaultName)}" required placeholder="e.g., Alex" maxlength="20" aria-label="Member name">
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