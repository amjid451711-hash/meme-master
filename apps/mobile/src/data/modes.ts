/**
 * The 20 game modes (docs/UI_SCREENS.md §7, docs/STAGE1_PLAN.md).
 * Stage 1 ships 10; the other 10 are disabled and labelled
 * "Coming Soon — Stage 2/3" in the Play hub. No mode is a dead button.
 *
 * This list mirrors the live `game_modes` seed (migration 0001) — the
 * DB status is authoritative at runtime (see src/services/catalog.ts)
 * and this list is the display order + offline fallback. FIXED 2026-11-30
 * (Step 4): the DB's 10 active modes are true-or-false + speed-round,
 * NOT meme-differences / meme-puzzle (those are coming_soon in the DB
 * and have no seed questions). An earlier version of this list had
 * them the other way round; it now matches the live seed.
 */
export type ModeCategory = 'Guess' | 'Speed' | 'Social' | 'Create' | 'Challenge';
export type ModeDifficulty = 'Easy' | 'Medium' | 'Hard' | 'Expert';

export interface GameMode {
  id: string;
  title: string;
  tagline: string;
  category: ModeCategory;
  difficulty: ModeDifficulty;
  stage: 1 | 2 | 3;
  enabled: boolean;
  emoji: string;
}

export const MODES: GameMode[] = [
  { id: 'guess-the-meme', title: 'Guess the Meme', tagline: 'Name that meme from the picture.', category: 'Guess', difficulty: 'Easy', stage: 1, enabled: true, emoji: '🤔' },
  { id: 'guess-the-template', title: 'Guess the Template', tagline: 'Which template is this?', category: 'Guess', difficulty: 'Medium', stage: 1, enabled: true, emoji: '🖼️' },
  { id: 'emoji-meme', title: 'Emoji Meme', tagline: 'Decode the meme from emojis.', category: 'Guess', difficulty: 'Easy', stage: 1, enabled: true, emoji: '😂' },
  { id: 'hidden-meme', title: 'Hidden Meme', tagline: 'Find the meme hiding in the image.', category: 'Guess', difficulty: 'Medium', stage: 1, enabled: true, emoji: '🔍' },
  { id: 'complete-the-caption', title: 'Complete the Caption', tagline: 'Finish the punchline.', category: 'Guess', difficulty: 'Medium', stage: 1, enabled: true, emoji: '✍️' },
  { id: 'guess-the-meme-sound', title: 'Guess the Meme Sound', tagline: 'Name the meme from the sound.', category: 'Guess', difficulty: 'Hard', stage: 1, enabled: true, emoji: '🔊' },
  { id: 'guess-the-video', title: 'Guess the Video', tagline: 'Name the viral clip.', category: 'Guess', difficulty: 'Hard', stage: 1, enabled: true, emoji: '🎬' },
  { id: 'guess-the-character', title: 'Guess the Character', tagline: 'Who is this meme character?', category: 'Guess', difficulty: 'Medium', stage: 1, enabled: true, emoji: '🦸' },
  { id: 'true-or-false', title: 'True or False', tagline: 'Meme facts — true or false?', category: 'Speed', difficulty: 'Easy', stage: 1, enabled: true, emoji: '✅' },
  { id: 'speed-round', title: 'Speed Round', tagline: 'Fast answers, big points.', category: 'Speed', difficulty: 'Expert', stage: 1, enabled: true, emoji: '⚡' },
  { id: 'meme-differences', title: 'Meme Differences', tagline: 'Spot the differences.', category: 'Challenge', difficulty: 'Medium', stage: 2, enabled: false, emoji: '👀' },
  { id: 'meme-puzzle', title: 'Meme Puzzle', tagline: 'Solve the meme puzzle.', category: 'Challenge', difficulty: 'Hard', stage: 2, enabled: false, emoji: '🧩' },
  { id: 'meme-battle', title: 'Meme Battle', tagline: 'Head-to-head meme duel.', category: 'Social', difficulty: 'Hard', stage: 3, enabled: false, emoji: '⚔️' },
  { id: 'play-with-friends', title: 'Play With Friends', tagline: 'Challenge your friends.', category: 'Social', difficulty: 'Easy', stage: 3, enabled: false, emoji: '👥' },
  { id: 'meme-caption-contest', title: 'Meme Caption Contest', tagline: 'Best caption wins the vote.', category: 'Social', difficulty: 'Medium', stage: 3, enabled: false, emoji: '🏆' },
  { id: 'meme-maker', title: 'Meme Maker', tagline: 'Make your own meme.', category: 'Create', difficulty: 'Easy', stage: 2, enabled: false, emoji: '🎨' },
  { id: 'rate-this-meme', title: 'Rate This Meme', tagline: 'Rate memes, climb the board.', category: 'Social', difficulty: 'Easy', stage: 3, enabled: false, emoji: '⭐' },
  { id: 'meme-ranking', title: 'Meme Ranking', tagline: 'Rank the memes, top to bottom.', category: 'Challenge', difficulty: 'Medium', stage: 3, enabled: false, emoji: '📊' },
  { id: 'daily-meme-challenge', title: 'Daily Meme Challenge', tagline: 'One fresh challenge a day.', category: 'Challenge', difficulty: 'Medium', stage: 2, enabled: false, emoji: '📅' },
  { id: 'meme-survival', title: 'Meme Survival', tagline: 'How long can you last?', category: 'Challenge', difficulty: 'Expert', stage: 3, enabled: false, emoji: '🔥' },
];

export function getMode(id: string): GameMode | undefined {
  return MODES.find((m) => m.id === id);
}

/** Local sample question used by the shared game shell (Step 1 only). */
export interface SampleQuestion {
  prompt: string;
  options: string[];
  correctIndex: number;
  hint: string;
}

export const SAMPLE_QUESTION: SampleQuestion = {
  prompt: 'Sample question — which of these is a meme template name?',
  options: ['Distracted Boyfriend', 'Blue Monday', 'Silent Tuesday', 'Sleepy Sunday'],
  correctIndex: 0,
  hint: 'Think of the famous stock-photo meme with a couple walking past another woman.',
};
