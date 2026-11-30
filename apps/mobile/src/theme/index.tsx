/**
 * MEME MASTER design tokens (Stage 1, Step 1).
 * Palette per docs/UI_SCREENS.md. Light + dark themes.
 */
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

export const palette = {
  navy: '#0F1226',
  purple: '#7C4DFF',
  pink: '#FF2E88',
  lime: '#B6FF3C',
  amber: '#FFC531',
  white: '#FFFFFF',
  surfaceLight: '#F4F5FB',
  surfaceDark: '#1A1E3A',
  mutedLight: '#5A5F7A',
  mutedDark: '#A7ACCE',
  danger: '#FF4D4D',
  success: '#22C55E',
} as const;

export type ThemeMode = 'light' | 'dark';

export interface Theme {
  mode: ThemeMode;
  colors: {
    background: string;
    surface: string;
    text: string;
    muted: string;
    border: string;
    primary: string;
    accent: string;
    lime: string;
    amber: string;
    danger: string;
    success: string;
    onPrimary: string;
    card: string;
  };
  spacing: { xs: number; sm: number; md: number; lg: number; xl: number; xxl: number };
  radius: { sm: number; md: number; lg: number; xl: number; pill: number };
  fontSize: { xs: number; sm: number; md: number; lg: number; xl: number; xxl: number; display: number };
}

const lightTheme: Theme = {
  mode: 'light',
  colors: {
    background: '#FFFFFF',
    surface: '#F4F5FB',
    text: '#0F1226',
    muted: '#5A5F7A',
    border: '#E2E4F0',
    primary: '#7C4DFF',
    accent: '#FF2E88',
    lime: '#B6FF3C',
    amber: '#FFC531',
    danger: '#FF4D4D',
    success: '#22C55E',
    onPrimary: '#FFFFFF',
    card: '#FFFFFF',
  },
  spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 },
  radius: { sm: 8, md: 12, lg: 16, xl: 24, pill: 999 },
  fontSize: { xs: 11, sm: 13, md: 15, lg: 18, xl: 22, xxl: 28, display: 34 },
};

const darkTheme: Theme = {
  mode: 'dark',
  colors: {
    background: '#0F1226',
    surface: '#1A1E3A',
    text: '#FFFFFF',
    muted: '#A7ACCE',
    border: '#2A2F55',
    primary: '#7C4DFF',
    accent: '#FF2E88',
    lime: '#B6FF3C',
    amber: '#FFC531',
    danger: '#FF4D4D',
    success: '#22C55E',
    onPrimary: '#FFFFFF',
    card: '#1A1E3A',
  },
  spacing: lightTheme.spacing,
  radius: lightTheme.radius,
  fontSize: lightTheme.fontSize,
};

export const themes: Record<ThemeMode, Theme> = { light: lightTheme, dark: darkTheme };

interface ThemeContextValue {
  theme: Theme;
  mode: ThemeMode;
  toggleTheme: () => void;
  setMode: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: lightTheme,
  mode: 'light',
  toggleTheme: () => undefined,
  setMode: () => undefined,
});

/**
 * NOTE (Stage 1): theme choice lives in React state only for now.
 * Persisting it (AsyncStorage) is a Step 3+ job — it resets on restart.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<ThemeMode>('light');
  const value = useMemo<ThemeContextValue>(
    () => ({
      theme: themes[mode],
      mode,
      toggleTheme: () => setMode((m) => (m === 'light' ? 'dark' : 'light')),
      setMode,
    }),
    [mode],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
