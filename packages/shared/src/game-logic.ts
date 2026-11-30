/**
 * Scoring, XP, coins and level logic for MEME MASTER.
 * Pure functions — no I/O, no network, no fake data.
 * Server-side scoring (Edge Functions) must use these same rules.
 */
import type { Difficulty } from './types';

export const BASE_POINTS: Record<Difficulty, number> = {
  easy: 100,
  medium: 200,
  hard: 300,
  expert: 500,
};

/** Extra points for answering fast: up to +50% of the base score. */
export const TIME_BONUS_MAX_FRACTION = 0.5;

/** +10 points per consecutive correct answer beyond the first, capped. */
export const STREAK_BONUS_PER_STEP = 10;
export const STREAK_BONUS_MAX = 100;

/** Coins awarded for one correct answer, by difficulty. */
export const COINS_PER_CORRECT: Record<Difficulty, number> = {
  easy: 5,
  medium: 10,
  hard: 15,
  expert: 25,
};

/** 1 XP per 10 points scored. */
export const POINTS_PER_XP = 10;

export const HINT_COST_COINS = 20;
export const EXTRA_LIFE_COST_COINS = 50;

export interface LevelTitle {
  level: number;
  title: string;
}

export const LEVEL_TITLES: LevelTitle[] = [
  { level: 1, title: 'Meme Beginner' },
  { level: 5, title: 'Meme Explorer' },
  { level: 10, title: 'Meme Expert' },
  { level: 20, title: 'Meme Master' },
  { level: 50, title: 'Meme Legend' },
  { level: 100, title: 'Meme God' },
];

/**
 * Points for one correct answer.
 *
 * - Base score by difficulty (easy 100 / medium 200 / hard 300 / expert 500).
 * - Time bonus: up to +50% of base, proportional to time left.
 *   Answering instantly earns the full bonus; answering at the buzzer earns 0.
 * - Streak bonus: +10 per consecutive correct answer beyond the first,
 *   capped at +100.
 *
 * `timeLeftSec` / `timeLimitSec` are clamped to sane ranges; a time limit
 * of 0 (untimed mode) simply earns no time bonus.
 */
export function pointsForAnswer(
  difficulty: Difficulty,
  timeLeftSec: number,
  timeLimitSec: number,
  streak: number,
): number {
  const base = BASE_POINTS[difficulty];
  const clampedLimit = Math.max(0, timeLimitSec);
  const clampedLeft = Math.min(Math.max(0, timeLeftSec), clampedLimit);
  const timeBonus =
    clampedLimit > 0
      ? Math.round(base * TIME_BONUS_MAX_FRACTION * (clampedLeft / clampedLimit))
      : 0;
  const streakBonus =
    streak > 1
      ? Math.min((streak - 1) * STREAK_BONUS_PER_STEP, STREAK_BONUS_MAX)
      : 0;
  return base + timeBonus + streakBonus;
}

/** XP earned from a total score: 1 XP per 10 points (rounded down). */
export function xpForScore(score: number): number {
  return Math.max(0, Math.floor(score / POINTS_PER_XP));
}

/** Coins earned for one correct answer at the given difficulty. */
export function coinsForCorrect(difficulty: Difficulty): number {
  return COINS_PER_CORRECT[difficulty];
}

/**
 * Cumulative XP required to have *completed* `level`.
 * xpForLevel(level) = 100 * level * (level + 1) / 2
 * (i.e. the sum of 100 + 200 + ... + 100*level).
 *
 * So level 1 spans 0–99 XP, level 2 spans 100–299 XP, level 3 spans
 * 300–599 XP, and so on. xpForLevel(0) is 0 by definition.
 */
export function xpForLevel(level: number): number {
  if (level <= 0) return 0;
  return (100 * level * (level + 1)) / 2;
}

/** The level a player with `xp` total XP is currently on (minimum 1). */
export function levelForXp(xp: number): number {
  const total = Math.max(0, Math.floor(xp));
  let level = 1;
  // Level L is held while total < xpForLevel(L).
  while (total >= xpForLevel(level)) {
    level += 1;
  }
  return level;
}

/** The display title for a level (highest title whose level <= given level). */
export function levelTitleForLevel(level: number): string {
  let title = LEVEL_TITLES[0]?.title ?? 'Meme Beginner';
  for (const entry of LEVEL_TITLES) {
    if (level >= entry.level) title = entry.title;
  }
  return title;
}

export interface LevelProgress {
  level: number;
  title: string;
  /** XP earned within the current level. */
  xpIntoLevel: number;
  /** XP needed to complete the current level. */
  xpForNextLevel: number;
  /** 0..1 progress through the current level. */
  progress: number;
}

/** Progress of `xp` total XP through its current level. */
export function xpProgressForLevel(xp: number): LevelProgress {
  const total = Math.max(0, Math.floor(xp));
  const level = levelForXp(total);
  const xpAtLevelStart = xpForLevel(level - 1);
  const xpAtLevelEnd = xpForLevel(level);
  const xpIntoLevel = total - xpAtLevelStart;
  const xpForNextLevel = xpAtLevelEnd - xpAtLevelStart;
  return {
    level,
    title: levelTitleForLevel(level),
    xpIntoLevel,
    xpForNextLevel,
    progress: xpForNextLevel > 0 ? xpIntoLevel / xpForNextLevel : 1,
  };
}
