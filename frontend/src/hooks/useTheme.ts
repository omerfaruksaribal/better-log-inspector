import { useEffect, useState } from 'react';

export type Theme = 'dark' | 'light';

/**
 * Dark/light theme state. The theme is applied as a data-theme attribute on
 * <html> (the CSS variables key off it) and persisted to localStorage so the
 * choice survives reloads.
 */
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(() => {
    const saved = localStorage.getItem('lv-theme');
    return saved === 'light' ? 'light' : 'dark';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('lv-theme', theme);
  }, [theme]);

  const toggleTheme = () =>
    setTheme((t) => (t === 'dark' ? 'light' : 'dark'));

  return { theme, toggleTheme };
}
