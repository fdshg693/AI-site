import { readStorage, THEME_STORAGE_KEY, writeStorage } from './storage';

type Theme = 'light' | 'dark';

function applyTheme(theme: string | null): void {
  if (theme === 'light' || theme === 'dark') document.documentElement.setAttribute('data-theme', theme);
  else document.documentElement.removeAttribute('data-theme');
}

function effectiveTheme(): Theme {
  const explicit = document.documentElement.getAttribute('data-theme');
  if (explicit === 'light' || explicit === 'dark') return explicit;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/** 明示の選択が無ければ OS の設定に従う。切り替えは localStorage に残す。 */
export function initTheme(button: HTMLButtonElement, onChange: () => void): void {
  applyTheme(readStorage(THEME_STORAGE_KEY));
  const label = () => {
    button.textContent = effectiveTheme() === 'dark' ? '☀ ライト' : '🌙 ダーク';
  };
  label();
  button.addEventListener('click', () => {
    const next: Theme = effectiveTheme() === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    writeStorage(THEME_STORAGE_KEY, next);
    label();
    onChange();
  });
  window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', () => {
    label();
    onChange();
  });
}
