import type { Board } from '@mitti/shared';

/** Where the engine meets the online part. Both stay empty, and cost nothing, while the game is played offline. */
export const results: { report?: (board: Board, score: number) => void } = {};
export const live: { leave?: () => void } = {};
