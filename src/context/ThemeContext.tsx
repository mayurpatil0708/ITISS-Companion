import React, { createContext, useContext, useEffect, useState, useRef, useCallback } from 'react';

export type Theme = 'dark' | 'light';

const LOGIN_THEME_KEY = 'itiss_login_theme';

type ThemePersistHandler = (theme: Theme) => void;

interface ThemeContextType {
  theme: Theme;
  toggleTheme: () => void;
  setTheme: (theme: Theme) => void;
  /** Apply theme without triggering the profile persistence handler (used on profile load). */
  applyThemeSilently: (theme: Theme) => void;
  /** Register a persistence handler for the currently authenticated profile. */
  registerPersistHandler: (handler: ThemePersistHandler | null) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

function readLoginTheme(): Theme {
  if (typeof window === 'undefined') return 'dark';
  try {
    const val = window.localStorage.getItem(LOGIN_THEME_KEY);
    return val === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<Theme>(() => readLoginTheme());
  const persistHandlerRef = useRef<ThemePersistHandler | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
      root.classList.remove('light');
    } else {
      root.classList.remove('dark');
      root.classList.add('light');
    }
    try {
      window.localStorage.setItem(LOGIN_THEME_KEY, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  const registerPersistHandler = useCallback((handler: ThemePersistHandler | null) => {
    persistHandlerRef.current = handler;
  }, []);

  const applyThemeSilently = useCallback((newTheme: Theme) => {
    setThemeState(newTheme === 'light' ? 'light' : 'dark');
  }, []);

  const setTheme = useCallback((newTheme: Theme) => {
    const resolved: Theme = newTheme === 'light' ? 'light' : 'dark';
    setThemeState(resolved);
    persistHandlerRef.current?.(resolved);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next: Theme = prev === 'dark' ? 'light' : 'dark';
      persistHandlerRef.current?.(next);
      return next;
    });
  }, []);

  return (
    <ThemeContext.Provider
      value={{ theme, toggleTheme, setTheme, applyThemeSilently, registerPersistHandler }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = (): ThemeContextType => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};
