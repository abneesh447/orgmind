'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';

const THEME_QUERY = '(prefers-color-scheme: dark)';
const THEME_KEY = 'orgmind-theme-choice';

const ThemeContext = createContext<{ dark: boolean; toggle: () => void }>({
  dark: false,
  toggle: () => undefined,
});

function systemPrefersDark() {
  return window.matchMedia(THEME_QUERY).matches;
}

function savedChoice() {
  const choice = sessionStorage.getItem(THEME_KEY);
  return choice === 'dark' || choice === 'light' ? choice : null;
}

function preferredDark() {
  const choice = savedChoice();
  if (choice === 'dark') return true;
  if (choice === 'light') return false;
  return systemPrefersDark();
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [dark, setDark] = useState(() => (typeof window === 'undefined' ? false : preferredDark()));

  useEffect(() => {
    const apply = () => {
      const next = preferredDark();
      setDark(next);
      document.documentElement.classList.toggle('dark', next);
    };
    apply();
    const media = window.matchMedia(THEME_QUERY);
    const onSystemChange = () => {
      if (!savedChoice()) apply();
    };
    media.addEventListener('change', onSystemChange);
    window.addEventListener('orgmind-theme-change', apply);
    return () => {
      media.removeEventListener('change', onSystemChange);
      window.removeEventListener('orgmind-theme-change', apply);
    };
  }, []);

  const toggle = () => {
    sessionStorage.setItem(THEME_KEY, dark ? 'light' : 'dark');
    window.dispatchEvent(new Event('orgmind-theme-change'));
  };

  return <ThemeContext.Provider value={{ dark, toggle }}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
