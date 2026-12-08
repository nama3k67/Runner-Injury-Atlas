/**
 * Light and dark theme (#178). The reader's choice stays in their own browser (ADR 0008):
 * "light" or "dark" in localStorage, nothing stored for "follow the system".
 */
export type ThemeChoice = 'system' | 'light' | 'dark';
export type Theme = 'light' | 'dark';

export const THEME_KEY = 'theme';
const DARK_QUERY = '(prefers-color-scheme: dark)';

export const parseChoice = (stored: string | null): ThemeChoice =>
  stored === 'light' || stored === 'dark' ? stored : 'system';

export const resolveTheme = (choice: ThemeChoice, systemDark: boolean): Theme =>
  choice === 'system' ? (systemDark ? 'dark' : 'light') : choice;

/** Sets the theme on <html>: the tokens in styles.css and native controls follow it. */
export const applyTheme = (theme: Theme) => {
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
};

export const systemDark = () => matchMedia(DARK_QUERY).matches;

export const readChoice = (): ThemeChoice => {
  try {
    return parseChoice(localStorage.getItem(THEME_KEY));
  } catch {
    return 'system';
  }
};

export const saveChoice = (choice: ThemeChoice) => {
  try {
    if (choice === 'system') localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, choice);
  } catch {
    // Storage blocked: the choice lasts until the page is left.
  }
};

/** Watches the system scheme; returns the unsubscribe. */
export const onSystemChange = (fn: (dark: boolean) => void) => {
  const mq = matchMedia(DARK_QUERY);
  const listener = (e: MediaQueryListEvent) => fn(e.matches);
  mq.addEventListener('change', listener);
  return () => mq.removeEventListener('change', listener);
};

/**
 * Inline in <head>, before the stylesheet paints: the same logic as above, as plain ES5, so a
 * stored "light" never flashes dark on the prerendered page.
 */
export const themeScript = `(function(){var c=null;try{c=localStorage.getItem(${JSON.stringify(THEME_KEY)})}catch(e){}var t=c==="light"||c==="dark"?c:matchMedia(${JSON.stringify(DARK_QUERY)}).matches?"dark":"light";var r=document.documentElement;r.dataset.theme=t;r.style.colorScheme=t})()`;
