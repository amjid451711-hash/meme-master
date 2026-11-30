/**
 * Tiny local game store (Stage 1, Step 1).
 * Plain React context + useState — no external state library.
 * Since Steps 3–5 this is ONLY the signed-out (guest) fallback for
 * Home: the store starts at 0 coins / 0 XP and nothing in the app
 * mutates it anymore — real coins/XP come from the server profile.
 * Nothing here is a real account, leaderboard entry, or purchase.
 *
 * Level math mirrors packages/shared/src/game-logic.ts (and
 * src/services/auth.tsx): cumulative XP to complete level L is
 * 100·L·(L+1)/2, level 1 spans 0–99 XP. An earlier Step 1 version
 * used a different subtractive rule (100·level per level); it was
 * reconciled in Step 6 so the guest fallback can never disagree
 * with the signed-in profile formula.
 */
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

export interface GameState {
  coins: number;
  xp: number;
  level: number;
  streak: number;
  gamesPlayed: number;
}

export interface GameStore extends GameState {
  addCoins: (amount: number) => void;
  spendCoins: (amount: number) => boolean;
  addXp: (amount: number) => void;
  incrementStreak: () => void;
  resetStreak: () => void;
  recordGamePlayed: () => void;
  resetAll: () => void;
}

const initialState: GameState = {
  coins: 0,
  xp: 0,
  level: 1,
  streak: 0,
  gamesPlayed: 0,
};

/**
 * Cumulative XP required to have *completed* `level`.
 * Mirrors packages/shared/src/game-logic.ts xpForLevel.
 */
export function xpForLevel(level: number): number {
  if (level <= 0) return 0;
  return (100 * level * (level + 1)) / 2;
}

/** The level a player with `xp` total XP is on (minimum 1). */
export function levelForXp(xp: number): number {
  const total = Math.max(0, Math.floor(xp));
  let level = 1;
  while (total >= xpForLevel(level)) {
    level += 1;
  }
  return level;
}

export function levelName(level: number): string {
  if (level >= 100) return 'Meme God';
  if (level >= 50) return 'Meme Legend';
  if (level >= 20) return 'Meme Master';
  if (level >= 10) return 'Meme Expert';
  if (level >= 5) return 'Meme Explorer';
  return 'Meme Beginner';
}

const GameContext = createContext<GameStore | null>(null);

export function GameProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<GameState>(initialState);

  const value = useMemo<GameStore>(() => {
    // XP is cumulative (never subtracted on level-up); the level is
    // derived from the total, same as the server profile formula.
    const addXp = (amount: number) => {
      setState((s) => {
        const xp = s.xp + amount;
        return { ...s, xp, level: levelForXp(xp) };
      });
    };
    return {
      ...state,
      addCoins: (amount: number) => setState((s) => ({ ...s, coins: Math.max(0, s.coins + amount) })),
      spendCoins: (amount: number) => {
        let ok = false;
        setState((s) => {
          if (s.coins < amount) return s;
          ok = true;
          return { ...s, coins: s.coins - amount };
        });
        return ok;
      },
      addXp,
      incrementStreak: () => setState((s) => ({ ...s, streak: s.streak + 1 })),
      resetStreak: () => setState((s) => ({ ...s, streak: 0 })),
      recordGamePlayed: () => setState((s) => ({ ...s, gamesPlayed: s.gamesPlayed + 1 })),
      resetAll: () => setState(initialState),
    };
  }, [state]);

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGameStore(): GameStore {
  const store = useContext(GameContext);
  if (!store) throw new Error('useGameStore must be used inside <GameProvider>');
  return store;
}
