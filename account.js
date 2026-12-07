import { apiRequest } from './api-client.js';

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
    login: ['WELCOME BACK', 'Log in', 'Use your email and password to continue.'],
    signup: ['GET STARTED', 'Create your account', 'Verify your email to start a shared household budget.'],
    code: ['EMAIL VERIFICATION', 'Check your email', 'Enter the 6-digit code. It expires in 5 minutes.'],
    forgot: ['ACCOUNT RECOVERY', 'Reset your password', 'We’ll send a reset code if an account matches that email.'],
    reset: ['ACCOUNT RECOVERY', 'Choose a new password', 'Enter the code from your email and choose a strong password.']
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

async function finishAuthentication() {
  if (inviteToken) {
    await apiRequest('households/invites/accept', { method: 'POST', body: { token: inviteToken } });
  }
  location.replace(next === 'settings' ? 'app.html#settings' : 'app.html');
}

async function submitRequest(button, action) {
  button.disabled = true;
  try {
    await action();
  } catch (error) {
    showMessage(error.message || 'Something went wrong. Please try again.', true);
  } finally {
    button.disabled = false;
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
    const result = await apiRequest('auth/signup', { method: 'POST', body: values });
    challengeId = result.challengeId;
    challengePurpose = 'verify-email';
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
    await apiRequest(path, {
      method: 'POST',
      body: { challengeId, code, trustDevice: document.getElementById('trust-device').checked }
    });
    await finishAuthentication();
  });
});

forms.forgot.addEventListener('submit', event => {
  event.preventDefault();
  const button = forms.forgot.querySelector('[type="submit"]');
  submitRequest(button, async () => {
    const result = await apiRequest('auth/forgot-password', { method: 'POST', body: getValues(forms.forgot) });
    if (result.challengeId) {
      challengeId = result.challengeId;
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

toggleAction.addEventListener('click', () => showScreen(screen === 'signup' ? 'login' : 'signup'));
document.querySelector('[data-action="forgot"]').addEventListener('click', () => showScreen('forgot'));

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
  clearInterval(resendTimer);
  button.textContent = `Resend code in ${seconds}s`;
  resendTimer = setInterval(() => {
    seconds -= 1;
    if (seconds <= 0) {
      clearInterval(resendTimer);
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
