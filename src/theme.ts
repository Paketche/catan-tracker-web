import { useEffect, useState, useSyncExternalStore } from 'react';

export type Theme = 'system' | 'light' | 'dark';
const THEME_KEY = 'catan-tracker-theme';
function systemDark() { return window.matchMedia('(prefers-color-scheme: dark)').matches; }
function subscribeSystem(listener: () => void) {
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  media.addEventListener('change', listener);
  return () => media.removeEventListener('change', listener);
}

export function readTheme(): Theme {
  try {
    const value = localStorage.getItem(THEME_KEY);
    if (value === 'light' || value === 'dark') return value;
  } catch { /* Use the system theme when storage is unavailable. */ }
  return 'system';
}

export function applyTheme(theme: Theme) {
  const dark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#171f1b' : '#f5efe3');
}

export function useTheme() {
  const [theme, setTheme] = useState<Theme>(readTheme);
  const prefersDark = useSyncExternalStore(subscribeSystem, systemDark);
  const dark = theme === 'dark' || (theme === 'system' && prefersDark);
  useEffect(() => {
    applyTheme(theme);
  }, [theme, dark]);
  function changeTheme(value: Theme) {
    setTheme(value);
    applyTheme(value);
    try { localStorage.setItem(THEME_KEY, value); } catch { /* The choice still applies for this session. */ }
  }
  return { dark, changeTheme };
}

