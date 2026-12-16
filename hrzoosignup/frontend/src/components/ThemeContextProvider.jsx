import React, { useEffect, useLayoutEffect, useState } from 'react';

export const themeStorageKey = 'hzsi-theme';

export const getSavedTheme = () => {
  try {
    return localStorage.getItem(themeStorageKey) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
};

export const initializeTheme = () => {
  const theme = getSavedTheme();
  document.documentElement.dataset.bsTheme = theme;
  return theme;
};

export const ThemeContext = React.createContext({ theme: 'light', toggleTheme: () => {} });

export const ThemeContextProvider = ({ children }) => {
  const [theme, setTheme] = useState(getSavedTheme);

  useLayoutEffect(() => {
    document.documentElement.dataset.bsTheme = theme;
  }, [theme]);

  useEffect(() => {
    const syncTheme = event => {
      if (event.key === themeStorageKey || event.key === null) setTheme(getSavedTheme());
    };
    window.addEventListener('storage', syncTheme);
    return () => window.removeEventListener('storage', syncTheme);
  }, []);

  const toggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    try {
      localStorage.setItem(themeStorageKey, nextTheme);
    } catch {
      // The switch still works when browser storage is unavailable.
    }
    setTheme(nextTheme);
  };

  return <ThemeContext.Provider value={{ theme, toggleTheme }}>{children}</ThemeContext.Provider>;
};
