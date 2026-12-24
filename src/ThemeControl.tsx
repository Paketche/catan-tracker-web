export function ThemeControl({ dark, onChange }: { dark: boolean; onChange: (dark: boolean) => void }) {
  return <button type="button" className="theme-switch" role="switch" aria-label="Dark mode" aria-checked={dark}
    title={dark ? 'Switch to light mode' : 'Switch to dark mode'} onClick={() => onChange(!dark)}>
    <span className="theme-switch-thumb" />
    <svg className="theme-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
    </svg>
    <svg className="theme-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
      <path d="M20.5 14A9 9 0 0 1 10 3.5 9 9 0 1 0 20.5 14Z" />
    </svg>
  </button>;
}
