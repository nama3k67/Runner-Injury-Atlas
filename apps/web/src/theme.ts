/**
 * Light by default, night by choice (HOME-4). The choice stays in the reader's own browser
 * (ADR 0008). The page is prerendered with data-theme="light" on <html>; styles.css does the rest.
 */
export type Theme = 'light' | 'dark';

export const THEME_KEY = 'theme';

/** Switches to the other look, remembers it, and returns it. */
export const toggleTheme = (): Theme => {
  const root = document.documentElement;
  const theme: Theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  // The whole page changes at once: transitions are off until the new colours are in place.
  root.dataset.switching = '';
  root.dataset.theme = theme;
  void root.offsetHeight; // Applies the new styles now, before transitions are allowed again.
  delete root.dataset.switching;
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Storage blocked: the choice lasts until the page is left.
  }
  return theme;
};

/** Inline in <head>, before the first paint, so a stored night look never flashes light. */
export const themeScript = `try{if(localStorage.getItem(${JSON.stringify(THEME_KEY)})==="dark")document.documentElement.dataset.theme="dark"}catch(e){}`;
