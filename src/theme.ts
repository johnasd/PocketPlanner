import { createContext, useContext } from 'react';

export interface Colors {
  bg: string;
  card: string;
  border: string;
  text: string;
  muted: string;
  accent: string;
  ok: string;
  warn: string;
  danger: string;
  /** Text/icon color drawn on top of accent, ok, warn and danger backgrounds. */
  onAccent: string;
}

export const darkColors: Colors = {
  bg: '#0F172A',
  card: '#1E293B',
  border: '#334155',
  text: '#F1F5F9',
  muted: '#94A3B8',
  accent: '#38BDF8',
  ok: '#4ADE80',
  warn: '#FBBF24',
  danger: '#F87171',
  onAccent: '#0F172A',
};

export const lightColors: Colors = {
  bg: '#F1F5F9',
  card: '#FFFFFF',
  border: '#CBD5E1',
  text: '#0F172A',
  muted: '#64748B',
  accent: '#0284C7',
  ok: '#16A34A',
  warn: '#D97706',
  danger: '#DC2626',
  onAccent: '#FFFFFF',
};

export const ThemeContext = createContext<Colors>(darkColors);

/** The active palette. Components call this and build their styles from it. */
export const useColors = () => useContext(ThemeContext);
