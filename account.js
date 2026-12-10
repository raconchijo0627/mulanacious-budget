import { apiRequest } from './api-client.js';
import { applyTheme, getThemePreference, setThemePreference } from './theme.js';

const forms = {
  login: document.getElementById('login-form'),
  signup: document.getElementById('signup-form'),
  code: document.getElementById('code-form'),
  forgot: document.getElementById('forgot-form'),
  reset: document.getElementById('reset-form')
};
const title = document.getElementById('account-title');
const eyebrow = document.getElementById('account-eyebrow');
const description = document.getElementById('account-description');
const message = document.getElementById('account-message');
const toggle = document.getElementById('account-toggle');
const togglePrompt = document.getElementById('account-toggle-prompt');
const toggleAction = document.getElementById('account-toggle-action');
const next = new URLSearchParams(location.search).get('next');
const inviteToken = new URLSearchParams(location.search).get('invite');
const PENDING_CHALLENGE_KEY = 'mulanacious-pending-auth';
let screen = 'login';
let challengeId = null;
let challengePurpose = 'login';
let resendTimer = null;

function showMessage(text, isError = false) {
  message.textContent = text;
  message.classList.remove('hidden', 'border-red-500', 'text-red-600', 'border-emerald-500', 'text-emerald-600');
  message.classList.add(isError ? 'border-red-500' : 'border-emerald-500', isError ? 'text-red-600' : 'text-emerald-600');
}

function showScreen(name) {
  screen = name;
  Object.entries(forms).forEach(([key, form]) => form.classList.toggle('hidden', key !== name));
  message.classList.add('hidden');
  toggle.classList.toggle('hidden', !['login', 'signup'].includes(name));
  const copy = {
    login: ['Welcome back', 'Log in', 'Use your email and password to continue.'],
    signup: ['Get started', 'Create your account', 'Verify your email to start a shared household budget.'],
    code: ['Email verification', 'Check your email', 'Enter the 6-digit code. It expires in 5 minutes.'],
    forgot: ['Account recovery', 'Reset your password', 'We’ll send a reset code if an account matches that email.'],
    reset: ['Account recovery', 'Choose a new password', 'Enter the code from your email and choose a strong password.']
  }[name];
  eyebrow.textContent = copy[0];
  title.textContent = copy[1];
  description.textContent = copy[2];
  if (['login', 'signup'].includes(name)) {
    togglePrompt.textContent = name === 'signup' ? 'Already have an account?' : 'New here?';
    toggleAction.textContent = name === 'signup' ? 'Log in' : 'Create an account';
  }
}

function getValues(form) {
  return Object.fromEntries(new FormData(form).entries());
}

async function finishAuthentication({ inviteAccepted = false } = {}) {
  if (inviteToken && !inviteAccepted) {
    await apiRequest('households/invites/accept', { method: 'POST', body: { token: inviteToken } });
  }
  sessionStorage.removeItem(PENDING_CHALLENGE_KEY);
  location.replace(next === 'settings' ? 'app.html#settings' : 'app.html');
}

function savePendingChallenge(purpose, id) {
  sessionStorage.setItem(PENDING_CHALLENGE_KEY, JSON.stringify({ purpose, id }));
}

async function submitRequest(button, action) {
  button.disabled = true;
  button.setAttribute('aria-busy', 'true');
  try {
    await action();
  } catch (error) {
    showMessage(error.message || 'Something went wrong. Please try again.', true);
  } finally {
    button.removeAttribute('aria-busy');
    // Keep the resend button locked while its countdown runs
    button.disabled = button.dataset.cooldown === 'true';
  }
}

forms.login.addEventListener('submit', event => {
  event.preventDefault();
  const button = forms.login.querySelector('[type="submit"]');
  submitRequest(button, async () => {
    const result = await apiRequest('auth/login', { method: 'POST', body: getValues(forms.login) });
    if (result.authenticated) return finishAuthentication();
    challengeId = result.challengeId;
    challengePurpose = 'login';
    savePendingChallenge(challengePurpose, challengeId);
    showScreen('code');
    startResendTimer();
    showMessage('We sent a sign-in code to your email.');
  });
});

forms.signup.addEventListener('submit', event => {
  event.preventDefault();
  const button = forms.signup.querySelector('[type="submit"]');
  submitRequest(button, async () => {
    const values = getValues(forms.signup);
    const result = await apiRequest('auth/signup', {
      method: 'POST',
      body: { ...values, ...(inviteToken ? { inviteToken } : {}) }
    });
    challengeId = result.challengeId;
    challengePurpose = 'verify-email';
    savePendingChallenge(challengePurpose, challengeId);
    showScreen('code');
    startResendTimer();
    showMessage('Check your email for the verification code.');
  });
});

forms.code.addEventListener('submit', event => {
  event.preventDefault();
  const button = forms.code.querySelector('[type="submit"]');
  submitRequest(button, async () => {
    const code = getValues(forms.code).code;
    const path = challengePurpose === 'verify-email' ? 'auth/verify-email' : 'auth/verify-login';
    const result = await apiRequest(path, {
      method: 'POST',
      body: { challengeId, code, trustDevice: document.getElementById('trust-device').checked }
    });
    sessionStorage.removeItem(PENDING_CHALLENGE_KEY);
    await finishAuthentication({ inviteAccepted: challengePurpose === 'verify-email' && result.inviteAccepted === true });
  });
});

forms.forgot.addEventListener('submit', event => {
  event.preventDefault();
  const button = forms.forgot.querySelector('[type="submit"]');
  submitRequest(button, async () => {
    const result = await apiRequest('auth/forgot-password', { method: 'POST', body: getValues(forms.forgot) });
    if (result.challengeId) {
      challengeId = result.challengeId;
      challengePurpose = 'reset_password';
      savePendingChallenge(challengePurpose, challengeId);
      showScreen('reset');
    } else {
      showScreen('login');
    }
    showMessage('If an account matches that address, a password reset code has been sent.');
  });
});

forms.reset.addEventListener('submit', event => {
  event.preventDefault();
  const button = forms.reset.querySelector('[type="submit"]');
  submitRequest(button, async () => {
    await apiRequest('auth/reset-password', { method: 'POST', body: { challengeId, ...getValues(forms.reset) } });
    showScreen('login');
    showMessage('Password updated. Log in with your new password.');
  });
});

document.querySelectorAll('[data-reveal]').forEach(button => {
  button.addEventListener('click', () => {
    const input = document.getElementById(button.dataset.reveal);
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    button.textContent = show ? 'Hide' : 'Show';
    button.setAttribute('aria-pressed', String(show));
    button.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
  });
});

toggleAction.addEventListener('click', () => showScreen(screen === 'signup' ? 'login' : 'signup'));
document.querySelector('[data-action="forgot"]').addEventListener('click', () => showScreen('forgot'));

document.querySelectorAll('[data-theme-toggle]').forEach(button => {
  button.addEventListener('click', () => {
    const current = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
    setThemePreference(current === 'dark' ? 'light' : 'dark');
  });
});
applyTheme(getThemePreference());
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
  if (getThemePreference() === 'system') applyTheme('system');
});

document.getElementById('resend-code').addEventListener('click', event => {
  const button = event.currentTarget;
  submitRequest(button, async () => {
    await apiRequest('auth/resend', { method: 'POST', body: { challengeId } });
    startResendTimer();
    showMessage('A new code has been sent.');
  });
});

function startResendTimer() {
  const button = document.getElementById('resend-code');
  let seconds = 60;
  button.disabled = true;
  button.dataset.cooldown = 'true';
  clearInterval(resendTimer);
  button.textContent = `Resend code in ${seconds}s`;
  resendTimer = setInterval(() => {
    seconds -= 1;
    if (seconds <= 0) {
      clearInterval(resendTimer);
      delete button.dataset.cooldown;
      button.disabled = false;
      button.textContent = 'Resend code';
    } else {
      button.textContent = `Resend code in ${seconds}s`;
    }
  }, 1000);
}

if (inviteToken) {
  showMessage('Sign in or create an account with the email address that received this invitation.');
}

try {
  const pending = JSON.parse(sessionStorage.getItem(PENDING_CHALLENGE_KEY) || 'null');
  if (pending && typeof pending.id === 'string' &&
      ['login', 'verify-email'].includes(pending.purpose)) {
    challengeId = pending.id;
    challengePurpose = pending.purpose;
    showScreen('code');
    startResendTimer();
    showMessage('Continue with the verification code sent to your email.');
  }
} catch (error) {
  sessionStorage.removeItem(PENDING_CHALLENGE_KEY);
}