/**
 * Shared constants for MEME MASTER: categories, game modes, palette.
 * Palette follows docs/UI_SCREENS.md (deep navy / electric purple /
 * hot pink / lime / amber, WCAG AA text contrast minimum).
 */
import type { GameModeSlug, MemeCategorySlug } from './types';

export type GameModeStage = 'active' | 'coming_soon';

export interface CategoryInfo {
  slug: MemeCategorySlug;
  nameEn: string;
  nameUr: string;
  sortOrder: number;
}

export const CATEGORIES: CategoryInfo[] = [
  { slug: 'classic', nameEn: 'Classic', nameUr: 'کلاسک', sortOrder: 1 },
  { slug: 'animals', nameEn: 'Animals', nameUr: 'جانور', sortOrder: 2 },
  { slug: 'movies', nameEn: 'Movies', nameUr: 'فلمیں', sortOrder: 3 },
  { slug: 'tv-shows', nameEn: 'TV Shows', nameUr: 'ٹی وی شوز', sortOrder: 4 },
  { slug: 'gaming', nameEn: 'Gaming', nameUr: 'گیمنگ', sortOrder: 5 },
  { slug: 'sports', nameEn: 'Sports', nameUr: 'کھیل', sortOrder: 6 },
  { slug: 'politics', nameEn: 'Politics', nameUr: 'سیاست', sortOrder: 7 },
  { slug: 'celebrities', nameEn: 'Celebrities', nameUr: 'مشہور شخصیات', sortOrder: 8 },
  { slug: 'desi', nameEn: 'Desi', nameUr: 'دیسی', sortOrder: 9 },
  { slug: 'school-life', nameEn: 'School Life', nameUr: 'اسکول لائف', sortOrder: 10 },
  { slug: 'office-life', nameEn: 'Office Life', nameUr: 'دفتر', sortOrder: 11 },
  { slug: 'internet-culture', nameEn: 'Internet Culture', nameUr: 'انٹرنیٹ کلچر', sortOrder: 12 },
];

export const CATEGORY_SLUGS: MemeCategorySlug[] = CATEGORIES.map((c) => c.slug);

export interface GameModeInfo {
  slug: GameModeSlug;
  nameEn: string;
  /** 'active' = ships in Stage 1; 'coming_soon' = later stage, disabled UI. */
  stage: GameModeStage;
  sortOrder: number;
}

export const GAME_MODES: GameModeInfo[] = [
  { slug: 'guess-the-meme', nameEn: 'Guess the Meme', stage: 'active', sortOrder: 1 },
  { slug: 'guess-the-template', nameEn: 'Guess the Template', stage: 'active', sortOrder: 2 },
  { slug: 'emoji-meme', nameEn: 'Emoji Meme', stage: 'active', sortOrder: 3 },
  { slug: 'hidden-meme', nameEn: 'Hidden Meme', stage: 'active', sortOrder: 4 },
  { slug: 'complete-the-caption', nameEn: 'Complete the Caption', stage: 'active', sortOrder: 5 },
  { slug: 'guess-the-meme-sound', nameEn: 'Guess the Meme Sound', stage: 'active', sortOrder: 6 },
  { slug: 'guess-the-video', nameEn: 'Guess the Video', stage: 'active', sortOrder: 7 },
  { slug: 'guess-the-character', nameEn: 'Guess the Character', stage: 'active', sortOrder: 8 },
  { slug: 'meme-differences', nameEn: 'Meme Differences', stage: 'active', sortOrder: 9 },
  { slug: 'meme-puzzle', nameEn: 'Meme Puzzle', stage: 'active', sortOrder: 10 },
  { slug: 'true-or-false', nameEn: 'True or False', stage: 'coming_soon', sortOrder: 11 },
  { slug: 'speed-round', nameEn: 'Speed Round', stage: 'coming_soon', sortOrder: 12 },
  { slug: 'meme-battle', nameEn: 'Meme Battle', stage: 'coming_soon', sortOrder: 13 },
  { slug: 'play-with-friends', nameEn: 'Play With Friends', stage: 'coming_soon', sortOrder: 14 },
  { slug: 'meme-caption-contest', nameEn: 'Meme Caption Contest', stage: 'coming_soon', sortOrder: 15 },
  { slug: 'meme-maker', nameEn: 'Meme Maker', stage: 'coming_soon', sortOrder: 16 },
  { slug: 'rate-this-meme', nameEn: 'Rate This Meme', stage: 'coming_soon', sortOrder: 17 },
  { slug: 'meme-ranking', nameEn: 'Meme Ranking', stage: 'coming_soon', sortOrder: 18 },
  { slug: 'daily-meme-challenge', nameEn: 'Daily Meme Challenge', stage: 'coming_soon', sortOrder: 19 },
  { slug: 'meme-survival', nameEn: 'Meme Survival', stage: 'coming_soon', sortOrder: 20 },
];

export const GAME_MODE_SLUGS: GameModeSlug[] = GAME_MODES.map((m) => m.slug);

export const ACTIVE_GAME_MODES: GameModeInfo[] = GAME_MODES.filter(
  (m) => m.stage === 'active',
);

export const COMING_SOON_GAME_MODES: GameModeInfo[] = GAME_MODES.filter(
  (m) => m.stage === 'coming_soon',
);

export const PALETTE = {
  navy: '#0F1226',
  navyLight: '#1B1F3B',
  purple: '#7C4DFF',
  pink: '#FF2E88',
  lime: '#B6FF3C',
  amber: '#FFC531',
  white: '#FFFFFF',
  black: '#000000',
  backgroundDark: '#0F1226',
  backgroundLight: '#FFFFFF',
  textDark: '#0F1226',
  textLight: '#FFFFFF',
  muted: '#8A8FA3',
} as const;

export type Palette = typeof PALETTE;
