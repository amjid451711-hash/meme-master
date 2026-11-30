/**
 * i18n dictionaries for MEME MASTER — English, Urdu and Roman Urdu.
 * Stage 1 ships these three locales; HI/AR/ES/FR/PT come later.
 * `t()` falls back to English for any missing key.
 */
import type { Language } from './types';

export type Locale = Language;

export type I18nKey =
  | 'appName'
  | 'tagline'
  | 'home'
  | 'play'
  | 'compete'
  | 'studio'
  | 'community'
  | 'profile'
  | 'dailyChallenge'
  | 'trending'
  | 'playNow'
  | 'comingSoon'
  | 'coins'
  | 'xp'
  | 'level'
  | 'login'
  | 'logout'
  | 'settings'
  | 'playAgain'
  | 'shareResult';

export type Dictionary = Record<I18nKey, string>;

export const en: Dictionary = {
  appName: 'Meme Master',
  tagline: 'Guess it. Laugh. Challenge everyone.',
  home: 'Home',
  play: 'Play',
  compete: 'Compete',
  studio: 'Meme Studio',
  community: 'Community',
  profile: 'Profile',
  dailyChallenge: 'Daily Meme Challenge',
  trending: 'Trending',
  playNow: 'Play Now',
  comingSoon: 'Coming Soon',
  coins: 'Coins',
  xp: 'XP',
  level: 'Level',
  login: 'Login',
  logout: 'Logout',
  settings: 'Settings',
  playAgain: 'Play Again',
  shareResult: 'Share Result',
};

export const ur: Dictionary = {
  appName: 'میم ماسٹر',
  tagline: 'اندازہ لگائیں۔ ہنسیں۔ سب کو چیلنج کریں۔',
  home: 'ہوم',
  play: 'کھیلیں',
  compete: 'مقابلہ',
  studio: 'میم اسٹوڈیو',
  community: 'کمیونٹی',
  profile: 'پروفائل',
  dailyChallenge: 'روزانہ میم چیلنج',
  trending: 'مقبول',
  playNow: 'ابھی کھیلیں',
  comingSoon: 'جلد آ رہا ہے',
  coins: 'سکے',
  xp: 'ایکس پی',
  level: 'لیول',
  login: 'لاگ ان',
  logout: 'لاگ آؤٹ',
  settings: 'ترتیبات',
  playAgain: 'دوبارہ کھیلیں',
  shareResult: 'نتیجہ شیئر کریں',
};

export const romanUr: Dictionary = {
  appName: 'Meme Master',
  tagline: 'Guess karo. Hanso. Sab ko challenge karo.',
  home: 'Home',
  play: 'Khelo',
  compete: 'Muqabla',
  studio: 'Meme Studio',
  community: 'Community',
  profile: 'Profile',
  dailyChallenge: 'Daily Meme Challenge',
  trending: 'Trending',
  playNow: 'Abhi Khelo',
  comingSoon: 'Jald Aa Raha Hai',
  coins: 'Coins',
  xp: 'XP',
  level: 'Level',
  login: 'Login',
  logout: 'Logout',
  settings: 'Settings',
  playAgain: 'Dobara Khelo',
  shareResult: 'Result Share Karo',
};

/** Full dictionary set, keyed by locale. */
export const dictionaries: Record<Locale, Dictionary> = {
  en,
  ur,
  'roman-ur': romanUr,
};

export const SUPPORTED_LOCALES: Locale[] = ['en', 'ur', 'roman-ur'];

/** Translate `key` for `locale`; falls back to English if missing. */
export function t(locale: Locale, key: I18nKey): string {
  return dictionaries[locale]?.[key] ?? en[key];
}
