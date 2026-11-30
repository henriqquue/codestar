'use client';

import React, { useEffect, useState } from 'react';

export type ThemeMode = 'dark' | 'light';

const THEME_STORAGE_KEY = 'codestar_theme';

function readInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'dark';
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') {
      return saved;
    }
  } catch {
    // ignora erro de acesso ao localStorage
  }
  return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
}

export const ThemeToggle: React.FC<{ compact?: boolean }> = () => {
  const [theme, setTheme] = useState<ThemeMode>('dark');

  useEffect(() => {
    const current = readInitialTheme();
    setTheme(current);
    document.documentElement.setAttribute('data-theme', current);

    const handleSync = () => {
      setTheme(readInitialTheme());
    };
    window.addEventListener('codestar-theme-change', handleSync);
    return () => window.removeEventListener('codestar-theme-change', handleSync);
  }, []);

  const toggleTheme = () => {
    const next: ThemeMode = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    document.documentElement.setAttribute('data-theme', next);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // ignora
    }
    window.dispatchEvent(new CustomEvent('codestar-theme-change'));
  };

  const isLight = theme === 'light';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isLight}
      onClick={toggleTheme}
      className={`theme-switch ${isLight ? 'is-light' : 'is-dark'}`}
      aria-label={isLight ? 'Ativar tema escuro' : 'Ativar tema claro'}
      title={isLight ? 'Mudar para tema escuro' : 'Mudar para tema claro'}
    >
      <span className="theme-switch-icon" aria-hidden="true">🌙</span>
      <span className="theme-switch-icon" aria-hidden="true">☀️</span>
      <span className="theme-switch-thumb" aria-hidden="true" />
    </button>
  );
};
