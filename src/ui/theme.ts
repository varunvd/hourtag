// Applies the theme the user picked (auto / light / dark) to HourTag's own pages.
import type { Prefs } from '@/core/settings';
import { loadPrefs, watchPrefs } from '@/lib/storage';

export function setTheme(theme: Prefs['theme']): void {
  if (theme === 'auto') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
}

export async function applyTheme(): Promise<void> {
  setTheme((await loadPrefs()).theme);
  watchPrefs((p) => setTheme(p.theme));
}
