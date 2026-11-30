/**
 * Shared types for MEME MASTER.
 * These mirror docs/DATABASE_SCHEMA.md (30 tables) — the DB itself is
 * created in a later step; these types are the app-side contract only.
 */

export type Difficulty = 'easy' | 'medium' | 'hard' | 'expert';

export type Language = 'en' | 'ur' | 'roman-ur';

export type GameModeSlug =
  | 'guess-the-meme'
  | 'guess-the-template'
  | 'emoji-meme'
  | 'hidden-meme'
  | 'complete-the-caption'
  | 'guess-the-meme-sound'
  | 'guess-the-video'
  | 'guess-the-character'
  | 'meme-differences'
  | 'meme-puzzle'
  | 'true-or-false'
  | 'speed-round'
  | 'meme-battle'
  | 'play-with-friends'
  | 'meme-caption-contest'
  | 'meme-maker'
  | 'rate-this-meme'
  | 'meme-ranking'
  | 'daily-meme-challenge'
  | 'meme-survival';

export type MemeCategorySlug =
  | 'classic'
  | 'animals'
  | 'movies'
  | 'tv-shows'
  | 'gaming'
  | 'sports'
  | 'politics'
  | 'celebrities'
  | 'desi'
  | 'school-life'
  | 'office-life'
  | 'internet-culture';

export interface User {
  id: string;
  email: string;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Profile {
  userId: string;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
  bio: string | null;
  language: Language;
  coins: number;
  xp: number;
  level: number;
  streakDays: number;
  lastPlayedAt: string | null;
  isVip: boolean;
  vipExpiresAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MemeCategory {
  id: string;
  slug: MemeCategorySlug;
  nameEn: string;
  nameUr: string | null;
  icon: string | null;
  sortOrder: number;
  isActive: boolean;
}

export interface Meme {
  id: string;
  title: string;
  description: string | null;
  imageUrl: string | null;
  videoUrl: string | null;
  audioUrl: string | null;
  categoryId: string;
  language: Language;
  isLicensed: boolean;
  sourceAttribution: string | null;
  createdBy: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Question {
  id: string;
  memeId: string;
  gameMode: GameModeSlug;
  difficulty: Difficulty;
  prompt: string;
  /** Correct answer text / id, depending on the mode. */
  correctAnswer: string;
  /** Wrong options shown to the player (empty for open-answer modes). */
  options: string[];
  hint: string | null;
  timeLimitSec: number;
  language: Language;
  isActive: boolean;
  createdAt: string;
}

export interface Answer {
  questionId: string;
  givenAnswer: string | null;
  isCorrect: boolean;
  timeTakenSec: number;
  pointsAwarded: number;
  answeredAt: string;
}

export type GameMode = GameModeSlug;

export interface GameSession {
  id: string;
  userId: string;
  mode: GameModeSlug;
  categoryId: string | null;
  difficulty: Difficulty;
  language: Language;
  status: 'in_progress' | 'completed' | 'abandoned';
  score: number;
  correctCount: number;
  totalQuestions: number;
  bestStreak: number;
  hintsUsed: number;
  startedAt: string;
  endedAt: string | null;
}

export interface GameResult {
  sessionId: string;
  userId: string;
  mode: GameModeSlug;
  difficulty: Difficulty;
  score: number;
  xpEarned: number;
  coinsEarned: number;
  correctCount: number;
  totalQuestions: number;
  bestStreak: number;
  accuracyPct: number;
  levelBefore: number;
  levelAfter: number;
  leveledUp: boolean;
  completedAt: string;
}

export interface CoinTransaction {
  id: string;
  userId: string;
  amount: number;
  /** Positive = earned, negative = spent. */
  type: 'earn' | 'spend' | 'purchase' | 'reward' | 'refund';
  reason: string;
  balanceAfter: number;
  createdAt: string;
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  username: string;
  avatarUrl: string | null;
  score: number;
  xp: number;
  level: number;
  country: string | null;
}

export interface Achievement {
  id: string;
  slug: string;
  titleEn: string;
  titleUr: string | null;
  descriptionEn: string;
  descriptionUr: string | null;
  icon: string | null;
  xpReward: number;
  coinReward: number;
  /** True when the user has unlocked this achievement. */
  unlocked: boolean;
  unlockedAt: string | null;
}

export interface Reward {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  type: 'daily' | 'streak' | 'achievement' | 'tournament' | 'vip';
  coinAmount: number;
  xpAmount: number;
  dayNumber: number | null;
  claimedAt: string | null;
}
