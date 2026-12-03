// localStorage は使えない環境（プライベートウィンドウ・ブロック設定）でも画面が動くように、必ず try/catch で包む。

export const STATE_STORAGE_KEY = 'openrouter-site:state';
export const THEME_STORAGE_KEY = 'openrouter-site:theme';

export function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // 保存できなくても表示は続ける
  }
}
