/**
 * @meme-master/shared — types, scoring/XP/coin logic, i18n, constants.
 * Re-exports everything so apps import from a single entry point:
 *   import { pointsForAnswer, t, GAME_MODES } from '@meme-master/shared';
 */
export * from './types';
export * from './game-logic';
export * from './i18n';
export * from './constants';
