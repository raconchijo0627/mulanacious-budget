const THEME_KEY = 'mulanacious-theme';
const THEMES = ['system', 'light', 'dark'];

export function getThemePreference() {
  try {
    const preference = localStorage.getItem(THEME_KEY);
    return THEMES.includes(preference) ? preference : 'system';
  } catch {
    return 'system';
  }
}

export function applyTheme(preference = getThemePreference()) {
  const resolved = preference === 'system'
    ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
    : preference;
  const root = document.documentElement;
  root.dataset.theme = resolved;
  root.classList.toggle('dark', resolved === 'dark');
  document.querySelector('meta[name="theme-color"]')?.setAttribute(
    'content',
    resolved === 'dark' ? '#0b1220' : '#f4f7fb'
  );
  window.Charts?.refreshTheme?.();
  updateThemeToggleButtons(resolved);
  return resolved;
}

export function updateThemeToggleButtons(resolved = document.documentElement.dataset.theme) {
  const isDark = resolved === 'dark';
  const icon = isDark
    ? '<circle cx="12" cy="12" r="4"></circle><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"></path>'
    : '<path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.463.402.807a6.5 6.5 0 0 0 8.268 8.268c.344-.215.829-.003.803.397z"></path>';
  document.querySelectorAll('[data-theme-toggle]').forEach(button => {
    button.setAttribute('aria-label', `Switch to ${isDark ? 'light' : 'dark'} mode`);
    button.title = `Switch to ${isDark ? 'light' : 'dark'} mode`;
    button.innerHTML = `<svg viewBox="0 0 24 24" class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icon}</svg><span class="sr-only">Switch to ${isDark ? 'light' : 'dark'} mode</span>`;
  });
}

export function setThemePreference(preference) {
  if (!THEMES.includes(preference)) throw new TypeError('Theme must be system, light, or dark.');
  if (preference === 'system') localStorage.removeItem(THEME_KEY);
  else localStorage.setItem(THEME_KEY, preference);
  return applyTheme(preference);
}
