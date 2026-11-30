/**
 * App-level UI state (Stage 1, Step 1).
 * `hasSeenOnboarding` lives in memory only — it resets on restart, so
 * onboarding shows again on a fresh launch. Persisting first-run
 * (AsyncStorage) is a Step 3+ job.
 */
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

interface AppStateValue {
  hasSeenOnboarding: boolean;
  markOnboardingSeen: () => void;
}

const AppStateContext = createContext<AppStateValue>({
  hasSeenOnboarding: false,
  markOnboardingSeen: () => undefined,
});

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [hasSeenOnboarding, setHasSeenOnboarding] = useState(false);
  const value = useMemo<AppStateValue>(
    () => ({ hasSeenOnboarding, markOnboardingSeen: () => setHasSeenOnboarding(true) }),
    [hasSeenOnboarding],
  );
  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState(): AppStateValue {
  return useContext(AppStateContext);
}
