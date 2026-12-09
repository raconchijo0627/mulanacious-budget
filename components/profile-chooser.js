import { apiRequest } from '../api-client.js';

const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, character => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
})[character]);

export function renderProfileChooser(container, profiles, onSelected) {
  container.innerHTML = `
    <section class="card max-w-3xl mx-auto p-6 sm:p-10" aria-labelledby="profile-chooser-title">
      <div class="flex justify-end mb-4">
        <button type="button" class="theme-toggle" data-theme-toggle aria-label="Switch theme"></button>
      </div>
      <p class="text-sm font-semibold text-sky-500 mb-2">PROFILE ACCESS</p>
      <h2 id="profile-chooser-title" class="text-3xl font-bold mb-2">Who’s budgeting?</h2>
      <p class="text-slate-500 mb-7">Choose a profile and enter its 4-digit PIN.</p>
      <div class="grid grid-cols-2 sm:grid-cols-3 gap-4" id="profile-cards">
        ${profiles.map(profile => `
          <button type="button" class="profile-card btn-secondary rounded-xl p-4 text-center" data-profile-id="${escapeHTML(profile.id)}">
            <span class="w-16 h-16 mx-auto mb-3 rounded-full bg-gradient-to-br from-sky-500 to-emerald-500 flex items-center justify-center text-white text-2xl font-bold">
              ${escapeHTML(profile.name.trim().charAt(0).toUpperCase())}
            </span>
            <span class="block font-semibold text-slate-900 dark:text-slate-100">${escapeHTML(profile.name)}</span>
            <span class="block text-xs text-slate-500 mt-1">${profile.isMain ? 'Main profile' : 'Family profile'}</span>
          </button>
        `).join('')}
      </div>
      <div id="profile-feedback" class="mt-5 text-sm" role="status" aria-live="polite"></div>
      <div id="profile-pin-panel" class="hidden mt-6 border-t border-border pt-5"></div>
      <div class="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
        <button type="button" id="forgot-main-pin" class="text-sm text-sky-500 hover:underline">Forgot the main profile PIN?</button>
        <button type="button" id="profile-logout" class="btn btn-logout">Log out</button>
      </div>
    </section>
  `;

  const feedback = container.querySelector('#profile-feedback');
  const panel = container.querySelector('#profile-pin-panel');
  const showError = error => {
    feedback.textContent = error.message || 'The request could not be completed.';
    feedback.className = 'mt-5 text-sm text-red-500';
  };

  container.querySelectorAll('[data-profile-id]').forEach(button => {
    button.addEventListener('click', () => {
      const profile = profiles.find(item => item.id === button.dataset.profileId);
      panel.classList.remove('hidden');
      panel.innerHTML = `
        <form id="profile-pin-form" class="space-y-3 max-w-sm mx-auto">
          <label for="profile-pin" class="form-label">PIN for ${escapeHTML(profile.name)}</label>
          <input id="profile-pin" name="pin" type="password" class="form-input text-center tracking-[0.5em] text-xl" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" autocomplete="off" required>
          <button type="submit" class="btn btn-primary w-full">Open profile</button>
        </form>
      `;
      const form = panel.querySelector('form');
      form.addEventListener('submit', async event => {
        event.preventDefault();
        const submit = form.querySelector('button[type="submit"]');
        submit.disabled = true;
        try {
          await apiRequest('profiles/select', {
            method: 'POST',
            body: { profileId: profile.id, pin: new FormData(form).get('pin') }
          });
          await onSelected();
        } catch (error) {
          showError(error);
          submit.disabled = false;
        }
      });
      panel.querySelector('input').focus();
    });
  });

  container.querySelector('#forgot-main-pin').addEventListener('click', () => {
    panel.classList.remove('hidden');
    panel.innerHTML = `
      <form id="pin-reset-request" class="space-y-3 max-w-sm mx-auto">
        <label for="pin-reset-password" class="form-label">Confirm your account password</label>
        <input id="pin-reset-password" name="password" type="password" class="form-input" autocomplete="current-password" required>
        <button type="submit" class="btn btn-primary w-full">Email a reset code</button>
      </form>
    `;
    panel.querySelector('form').addEventListener('submit', async event => {
      event.preventDefault();
      const form = event.currentTarget;
      const button = form.querySelector('button');
      button.disabled = true;
      try {
        const { challengeId } = await apiRequest('profiles/pin/reset/request', {
          method: 'POST',
          body: Object.fromEntries(new FormData(form))
        });
        panel.innerHTML = `
          <form id="pin-reset-verify" class="space-y-3 max-w-sm mx-auto">
            <label for="pin-reset-code" class="form-label">6-digit email code</label>
            <input id="pin-reset-code" name="code" type="text" class="form-input" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code" required>
            <label for="pin-reset-new" class="form-label">New 4-digit PIN</label>
            <input id="pin-reset-new" name="newPin" type="password" class="form-input" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" autocomplete="off" required>
            <button type="submit" class="btn btn-primary w-full">Reset PIN</button>
          </form>
        `;
        panel.querySelector('form').addEventListener('submit', async verifyEvent => {
          verifyEvent.preventDefault();
          const verifyForm = verifyEvent.currentTarget;
          const verifyButton = verifyForm.querySelector('button');
          verifyButton.disabled = true;
          try {
            await apiRequest('profiles/pin/reset/verify', {
              method: 'POST',
              body: { challengeId, ...Object.fromEntries(new FormData(verifyForm)) }
            });
            feedback.textContent = 'PIN reset. Select your main profile and use the new PIN.';
            feedback.className = 'mt-5 text-sm text-emerald-500';
            panel.classList.add('hidden');
          } catch (error) {
            showError(error);
            verifyButton.disabled = false;
          }
        });
      } catch (error) {
        showError(error);
        button.disabled = false;
      }
    });
  });

  container.querySelector('#profile-logout').addEventListener('click', async event => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      await apiRequest('auth/logout', { method: 'POST', body: {} });
      location.replace('account.html');
    } catch (error) {
      showError(error);
      button.disabled = false;
    }
  });
}
