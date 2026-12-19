import { AppearanceMode } from '../types';

/**
 * Applies the selected appearance mode ('light' | 'dark' | 'system')
 * to the root <html> element using Tailwind CSS v4's `.dark` class strategy.
 */
export function applyAppearanceMode(mode: AppearanceMode): void {
  if (typeof window === 'undefined') return;
  const root = document.documentElement;
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const shouldBeDark = mode === 'dark' || (mode === 'system' && prefersDark);

  root.classList.toggle('dark', shouldBeDark);
}

export function watchSystemTheme(mode: AppearanceMode, onChange: () => void): () => void {
  if (typeof window === 'undefined' || mode !== 'system') {
    return () => {};
  }
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  const listener = () => {
    applyAppearanceMode('system');
    onChange();
  };
  mq.addEventListener('change', listener);
  return () => mq.removeEventListener('change', listener);
}
